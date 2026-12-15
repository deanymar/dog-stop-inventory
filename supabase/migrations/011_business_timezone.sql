-- 011_business_timezone.sql   [P7, Dec 14 2026]
-- WHAT:  One business timezone for the whole app, set by an admin. It decides what "today" is.
--        1) app_settings.business_timezone (default America/Chicago), checked against the real timezone list.
--        2) get_business_timezone(): every signed-in user can read it (site staff cannot read app_settings itself).
--        3) set_business_timezone(): admins only.
--        4) v_lead_time_alerts: waiting days use the business-timezone date, not the UTC date.
-- WHY:   After 6 PM Central the UTC date is already tomorrow, so "days since ordered" was one too high in the evening (QA test A4).
-- ORDER: run this, then redeploy send-alerts (it reads the setting), then run supabase/cron/send_alerts_hourly.sql, then merge the page.
--        The page falls back to Central when this has not been run, so the merge order is safe either way.
-- ROLLBACK: restore the view from 010, drop the two functions, then: alter table public.app_settings drop column business_timezone;
--           and re-run the old hourly job (it had 'America/Chicago' written in it).

create or replace function public.is_valid_timezone(p text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names n where n.name = p);
$$;

alter table public.app_settings
  add column if not exists business_timezone text not null default 'America/Chicago';
alter table public.app_settings drop constraint if exists app_settings_business_timezone_valid;
alter table public.app_settings
  add constraint app_settings_business_timezone_valid check (public.is_valid_timezone(business_timezone));

-- Read for every signed-in role (returns only the timezone name)
create or replace function public.get_business_timezone()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.business_timezone from public.app_settings s where s.app_settings_id = 1;
$$;
revoke execute on function public.get_business_timezone() from public, anon;
grant execute on function public.get_business_timezone() to authenticated;

-- Admins change it
create or replace function public.set_business_timezone(p_tz text)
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
  if not public.is_valid_timezone(p_tz) then
    raise exception 'That is not a valid timezone name';
  end if;
  update public.app_settings set business_timezone = p_tz where app_settings_id = 1;
end;
$$;
revoke execute on function public.set_business_timezone(text) from public, anon;
grant execute on function public.set_business_timezone(text) to authenticated;

-- Alerts view: same rules as 010, but "today" is the business-timezone date
create or replace view public.v_lead_time_alerts with (security_invoker = true) as
WITH base AS (
  SELECT s.order_id,
         o.order_number,
         s.sku_id,
         k.sku_code,
         s.supplier_id,
         sup.name AS supplier_name,
         s.first_arrival_date,
         s.lead_time_days,
         ((now() AT TIME ZONE settings.business_timezone)::date - s.order_date) AS waiting_days,
         (s.first_arrival_date IS NOT NULL AND COALESCE(s.quantity_received, 0) < ol.quantity_ordered) AS is_short,
         b.baseline_days,
         settings.alert_grace_days
    FROM v_order_line_status s
    JOIN v_sku_baseline b ON b.order_id = s.order_id AND b.sku_id = s.sku_id AND NOT b.supplier_id IS DISTINCT FROM s.supplier_id
    JOIN orders o ON o.order_id = s.order_id
    JOIN skus k ON k.sku_id = s.sku_id
    JOIN suppliers sup ON sup.supplier_id = s.supplier_id
    JOIN order_lines ol ON ol.order_id = s.order_id AND ol.sku_id = s.sku_id
    CROSS JOIN app_settings settings
   WHERE b.baseline_days IS NOT NULL
     AND o.closed_at IS NULL
), classified AS (
  SELECT base.*,
         CASE
           WHEN first_arrival_date IS NULL THEN
             CASE
               WHEN waiting_days::numeric > baseline_days + alert_grace_days + 14 THEN 'long overdue'
               WHEN waiting_days::numeric > baseline_days + alert_grace_days      THEN 'in transit overdue'
             END
           WHEN lead_time_days::numeric > baseline_days + alert_grace_days THEN 'arrived late'
           WHEN is_short AND waiting_days::numeric > baseline_days + alert_grace_days THEN 'partial overdue'
         END AS alert_status,
         CASE
           WHEN first_arrival_date IS NULL THEN waiting_days
           WHEN lead_time_days::numeric > baseline_days + alert_grace_days THEN lead_time_days
           WHEN is_short THEN waiting_days
           ELSE lead_time_days
         END AS days
    FROM base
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
       alert_status
  FROM classified
 WHERE alert_status IS NOT NULL;

grant select on public.v_lead_time_alerts to authenticated, service_role;
