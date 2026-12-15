-- 013_close_reason_lkp.sql   [P7, Dec 14 2026]
-- WHAT:  1) close_reason_lkp: the list of reasons an order can be closed with (integer key, like alert_status_lkp). A new reason is a new row.
--        2) orders.close_reason_id: which reason an order was closed with (links to the list). The text column orders.close_reason stays and
--           is filled with the reason's words at the moment of closing, so every existing view and the dashboard "Reason" column keep working.
--        3) close_order(order id, reason id): replaces the old close_order(order id, free text). Admins and purchasers only.
--        4) Closed orders that already have a reason text are linked to the matching list row.
-- WHY:   The trash can on the order history page now CLOSES an order with a reason instead of deleting it (QA F2). The order, its lines
--        and its deliveries stay; only closed_at, close_reason and close_reason_id are set. Closed orders leave the alerts, so reminders stop.
-- ORDER: run this BEFORE merging the page. (The old page never called close_order, so nothing else depends on the old version.)
-- ROLLBACK: recreate close_order(bigint, text) from 008, then: alter table public.orders drop column close_reason_id;
--           drop table public.close_reason_lkp;

create table if not exists public.close_reason_lkp (
  close_reason_id integer generated always as identity primary key,
  reason_text     text    not null unique,
  sort_order      integer not null default 0,
  is_active       boolean not null default true
);
insert into public.close_reason_lkp (reason_text, sort_order) values
  ('Cancelled, no longer needed', 1),
  ('Duplicate order',             2),
  ('Wrong item ordered',          3),
  ('Supplier could not ship',     4),
  ('Received, order complete',    5),
  ('Other',                       6)
on conflict (reason_text) do nothing;

alter table public.close_reason_lkp enable row level security;
drop policy if exists "signed in can read close reasons" on public.close_reason_lkp;
create policy "signed in can read close reasons" on public.close_reason_lkp
  for select to authenticated using (true);
grant select on public.close_reason_lkp to authenticated, service_role;

alter table public.orders
  add column if not exists close_reason_id integer references public.close_reason_lkp (close_reason_id);
create index if not exists orders_close_reason_id_idx on public.orders (close_reason_id);

-- Link orders that were already closed with a reason text from the list
update public.orders o
   set close_reason_id = l.close_reason_id
  from public.close_reason_lkp l
 where o.closed_at is not null and o.close_reason_id is null and o.close_reason = l.reason_text;

-- Close an order with a reason from the list
drop function if exists public.close_order(bigint, text);
create or replace function public.close_order(p_order_id bigint, p_reason_id integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text;
begin
  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.role in ('admin', 'purchaser') and p.is_active
  ) then
    raise exception 'Only admins and purchasers can close an order';
  end if;
  select r.reason_text into v_text from public.close_reason_lkp r where r.close_reason_id = p_reason_id and r.is_active;
  if v_text is null then
    raise exception 'Choose a reason from the list';
  end if;
  update public.orders
     set closed_at = now(), close_reason = v_text, close_reason_id = p_reason_id
   where order_id = p_order_id and closed_at is null;
  if not found then
    raise exception 'This order is already closed or does not exist';
  end if;
end;
$$;
revoke execute on function public.close_order(bigint, integer) from public, anon;
grant execute on function public.close_order(bigint, integer) to authenticated;
