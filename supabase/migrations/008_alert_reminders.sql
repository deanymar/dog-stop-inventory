-- 008_alert_reminders.sql   [P7, Dec 13 2026]
-- WHAT:  1) alert_status: a lookup table of allowed alert statuses. A new status is a new row, not a database rule change.
--        2) orders can be closed (cancelled, never arrived...). A closed order leaves the alerts view, so its reminders stop.
--        3) alert_notifications may hold many rows per order line and recipient, so reminders can be logged every 3 days.
--        4) app_settings.alert_send_hour: the Central-time hour (0-23) when the automatic alert message goes out.
--        5) v_lead_time_alerts: same rule as before, plus closed orders are left out.
--        6) alert_lines_sent() also returns last_sent, so the dashboard can show when a line was last sent.
--        7) set_alert_send_hour() (admins only), close_order() (admins and purchasers).
--        8) v_order_status: state (Open / Arrived / Closed) and is_partial (arrived, but some line is short).
-- ORDER: run this BEFORE deploying send-alerts v13 and BEFORE merging the index.html change.
-- SAFETY: nothing is deleted. The one-row-per-status rule is dropped; the log keeps every row.

-- 1. Alert statuses (lookup table)
create table if not exists public.alert_status (
  status      text primary key,
  label       text not null,
  description text not null,
  sort_order  integer not null default 0
);
insert into public.alert_status (status, label, description, sort_order) values
  ('in transit overdue', 'In transit',    'Not arrived yet and past the baseline plus the grace days.', 1),
  ('arrived late',       'Arrived late',  'Arrived, and later than the baseline plus the grace days.',   2)
on conflict (status) do nothing;
alter table public.alert_status enable row level security;
drop policy if exists "signed in can read alert statuses" on public.alert_status;
create policy "signed in can read alert statuses" on public.alert_status
  for select to authenticated using (true);

-- Replace the hard-coded check on alert_notifications with a foreign key to the lookup table
alter table public.alert_notifications drop constraint if exists alert_notifications_alert_status_check;
alter table public.alert_notifications drop constraint if exists alert_notifications_alert_status_fkey;
alter table public.alert_notifications
  add constraint alert_notifications_alert_status_fkey foreign key (alert_status) references public.alert_status (status);

-- 2. Closing an order
alter table public.orders add column if not exists closed_at timestamptz;
alter table public.orders add column if not exists close_reason text;

-- 3. Repeat reminders
alter table public.alert_notifications drop constraint if exists alert_notifications_order_status_recipient_key;
create index if not exists alert_notifications_line_recipient_idx
  on public.alert_notifications (order_id, sku_id, recipient_id, sent_at desc);

-- 4. Send hour (Central time)
alter table public.app_settings
  add column if not exists alert_send_hour integer not null default 8
  check (alert_send_hour between 0 and 23);

-- 5. View: closed orders are left out
create or replace view public.v_lead_time_alerts with (security_invoker = true) as
 WITH alert_input AS (
         SELECT s.order_id,
            o.order_number,
            s.sku_id,
            k.sku_code,
            s.supplier_id,
            sup.name AS supplier_name,
                CASE
                    WHEN s.first_arrival_date IS NOT NULL THEN s.lead_time_days
                    ELSE CURRENT_DATE - s.order_date
                END AS days,
            b.baseline_days,
            settings.alert_grace_days,
            s.first_arrival_date
           FROM v_order_line_status s
             JOIN v_sku_baseline b ON b.order_id = s.order_id AND b.sku_id = s.sku_id AND NOT b.supplier_id IS DISTINCT FROM s.supplier_id
             JOIN orders o ON o.order_id = s.order_id
             JOIN skus k ON k.sku_id = s.sku_id
             JOIN suppliers sup ON sup.supplier_id = s.supplier_id
             CROSS JOIN app_settings settings
          WHERE b.baseline_days IS NOT NULL
            AND o.closed_at IS NULL
        )
 SELECT order_id,
    order_number,
    sku_id,
    sku_code,
    supplier_id,
    supplier_name,
    days,
    baseline_days,
    days::numeric - baseline_days AS days_over,
        CASE
            WHEN first_arrival_date IS NOT NULL THEN 'arrived late'::text
            ELSE 'in transit overdue'::text
        END AS alert_status
   FROM alert_input
  WHERE first_arrival_date IS NOT NULL AND days::numeric > (baseline_days + alert_grace_days::numeric)
     OR first_arrival_date IS NULL AND days::numeric > (baseline_days + alert_grace_days::numeric);

-- 6. Posted status with the last send time (used by the dashboard)
drop function if exists public.alert_lines_sent();
create function public.alert_lines_sent()
returns table (order_id bigint, sku_id bigint, last_sent timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select n.order_id, n.sku_id, max(n.sent_at)
  from public.alert_notifications as n
  group by n.order_id, n.sku_id;
$$;
revoke execute on function public.alert_lines_sent() from public, anon;
grant execute on function public.alert_lines_sent() to authenticated;

-- 7a. Admin sets the send hour
create or replace function public.set_alert_send_hour(p_hour integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.role = 'admin' and p.is_active
  ) then
    raise exception 'Admins only';
  end if;
  if p_hour is null or p_hour < 0 or p_hour > 23 then
    raise exception 'The send hour must be between 0 and 23';
  end if;
  update public.app_settings set alert_send_hour = p_hour where app_settings_id = 1;
end;
$$;
revoke execute on function public.set_alert_send_hour(integer) from public, anon;
grant execute on function public.set_alert_send_hour(integer) to authenticated;

-- 7b. Close an order (stops its reminders). Used later by the order history page.
create or replace function public.close_order(p_order_id bigint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.role in ('admin', 'purchaser') and p.is_active
  ) then
    raise exception 'Only admins and purchasers can close an order';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'Choose a reason';
  end if;
  update public.orders
     set closed_at = now(), close_reason = p_reason
   where order_id = p_order_id and closed_at is null;
end;
$$;
revoke execute on function public.close_order(bigint, text) from public, anon;
grant execute on function public.close_order(bigint, text) to authenticated;

-- 8. Order status for the dashboard (Open / Arrived / Closed) and the partial flag.
--    Arrived = at least one delivery recorded. Closed = closed_at is set (takes priority).
--    is_partial = the order has arrived, and at least one line has less received than ordered (or nothing received for a line).
create or replace view public.v_order_status with (security_invoker = true) as
select
  o.order_id,
  o.order_number,
  o.order_date,
  o.supplier_id,
  sup.name as supplier_name,
  o.site_id,
  o.closed_at,
  o.close_reason,
  (select min(ir.arrival_date) from public.inventory_records ir where ir.order_id = o.order_id) as first_arrival_date,
  case
    when o.closed_at is not null then 'Closed'
    when exists (select 1 from public.inventory_records ir where ir.order_id = o.order_id) then 'Arrived'
    else 'Open'
  end as state,
  (
    exists (select 1 from public.inventory_records ir where ir.order_id = o.order_id)
    and exists (
      select 1
      from public.order_lines l
      left join (
        select ir.order_id, ir.sku_id, sum(ir.quantity_received) as qty
        from public.inventory_records ir
        group by ir.order_id, ir.sku_id
      ) rec on rec.order_id = l.order_id and rec.sku_id = l.sku_id
      where l.order_id = o.order_id
        and coalesce(rec.qty, 0) < l.quantity_ordered
    )
  ) as is_partial
from public.orders o
join public.suppliers sup on sup.supplier_id = o.supplier_id;

-- 9. Read access for the dashboard KPI row. Views made in SQL get no grant for signed-in users automatically.
--    Added after the KPI row stayed empty on Dec 13 2026. security_invoker is on, so Row Level Security still applies.
grant select on public.v_order_status to authenticated, service_role;
