-- 014_drop_close_reason_text.sql   [P7, Dec 14 2026]
-- WHAT:  The order stores ONLY close_reason_id (the link to close_reason_lkp). The copied text column orders.close_reason is removed.
--        1) v_order_status and v_order_line_state still show a column called close_reason, but the words now come from close_reason_lkp
--           (so the dashboard Closed list needs no change).
--        2) close_order() no longer writes text; it sets closed_at and close_reason_id.
--        3) orders.close_reason (text) is dropped.
-- WHY:   Dean: the orders table needs only the reason id (QA F2). One place for the wording; rename a reason once and every order follows.
-- SAFETY: stops with an error, changing nothing, if any order still has reason text without a reason id.
-- ORDER: after 013. Safe before or after merging the page (the page reads close_reason_id and the views).
-- ROLLBACK: alter table public.orders add column close_reason text; update public.orders o set close_reason = l.reason_text
--           from public.close_reason_lkp l where l.close_reason_id = o.close_reason_id; then restore the views from 008 and 012.

do $$
begin
  if exists (select 1 from public.orders where close_reason is not null and close_reason_id is null) then
    raise exception 'Some orders have a close reason text but no close_reason_id. Link them first.';
  end if;
end $$;

-- 1) Views: same columns in the same order, the reason words now come from the list
create or replace view public.v_order_status with (security_invoker = true) as
 SELECT o.order_id,
    o.order_number,
    o.order_date,
    o.supplier_id,
    sup.name AS supplier_name,
    o.site_id,
    o.closed_at,
    cr.reason_text AS close_reason,
    ( SELECT min(ir.arrival_date) AS min
           FROM inventory_records ir
          WHERE ir.order_id = o.order_id) AS first_arrival_date,
        CASE
            WHEN o.closed_at IS NOT NULL THEN 'Closed'::text
            WHEN (EXISTS ( SELECT 1
               FROM inventory_records ir
              WHERE ir.order_id = o.order_id)) THEN 'Arrived'::text
            ELSE 'Open'::text
        END AS state,
    (EXISTS ( SELECT 1
           FROM inventory_records ir
          WHERE ir.order_id = o.order_id)) AND (EXISTS ( SELECT 1
           FROM order_lines l
             LEFT JOIN ( SELECT ir.order_id,
                    ir.sku_id,
                    sum(ir.quantity_received) AS qty
                   FROM inventory_records ir
                  GROUP BY ir.order_id, ir.sku_id) rec ON rec.order_id = l.order_id AND rec.sku_id = l.sku_id
          WHERE l.order_id = o.order_id AND COALESCE(rec.qty, 0::numeric) < l.quantity_ordered)) AS is_partial
   FROM orders o
     JOIN suppliers sup ON sup.supplier_id = o.supplier_id
     LEFT JOIN close_reason_lkp cr ON cr.close_reason_id = o.close_reason_id;

create or replace view public.v_order_line_state with (security_invoker = true) as
select o.order_id,
       o.order_number,
       o.order_date,
       o.supplier_id,
       sup.name as supplier_name,
       o.site_id,
       o.closed_at,
       cr.reason_text as close_reason,
       l.sku_id,
       k.sku_code,
       l.quantity_ordered,
       coalesce(rec.qty, 0) as quantity_received,
       rec.first_arrival_date,
       case
         when o.closed_at is not null then 'Closed'
         when rec.first_arrival_date is not null then 'Arrived'
         else 'Open'
       end as state,
       (rec.first_arrival_date is not null and coalesce(rec.qty, 0) < l.quantity_ordered) as is_partial
  from public.order_lines l
  join public.orders o on o.order_id = l.order_id
  join public.suppliers sup on sup.supplier_id = o.supplier_id
  join public.skus k on k.sku_id = l.sku_id
  left join public.close_reason_lkp cr on cr.close_reason_id = o.close_reason_id
  left join (
    select ir.order_id, ir.sku_id, sum(ir.quantity_received) as qty, min(ir.arrival_date) as first_arrival_date
      from public.inventory_records ir
     group by ir.order_id, ir.sku_id
  ) rec on rec.order_id = l.order_id and rec.sku_id = l.sku_id;

grant select on public.v_order_status, public.v_order_line_state to authenticated, service_role;

-- 2) close_order: no text copy any more
create or replace function public.close_order(p_order_id bigint, p_reason_id integer)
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
  if not exists (select 1 from public.close_reason_lkp r where r.close_reason_id = p_reason_id and r.is_active) then
    raise exception 'Choose a reason from the list';
  end if;
  update public.orders
     set closed_at = now(), close_reason_id = p_reason_id
   where order_id = p_order_id and closed_at is null;
  if not found then
    raise exception 'This order is already closed or does not exist';
  end if;
end;
$$;
revoke execute on function public.close_order(bigint, integer) from public, anon;
grant execute on function public.close_order(bigint, integer) to authenticated;

-- 3) Drop the text column
alter table public.orders drop column if exists close_reason;
