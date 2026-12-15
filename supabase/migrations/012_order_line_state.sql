-- 012_order_line_state.sql   [P7, Dec 14 2026]
-- WHAT:  v_order_line_state: one row per order LINE (order + SKU) with its own state, so the dashboard KPI tiles can follow the SKU filter.
--        state: Closed (the order is closed) / Arrived (this SKU has a delivery on the order) / Open (this SKU has not arrived).
--        is_partial: this line arrived but received less than ordered.
-- WHY:   v_order_status is one row per order. A two-line order can have one line arrived and one open, so per-SKU counts need lines (QA F5).
-- SAFETY: a new read-only view; nothing is changed or deleted. security_invoker, so the caller's own row access applies.
-- ORDER: run before merging the page. Without it the tiles keep counting per order (the page falls back silently).
-- ROLLBACK: drop view public.v_order_line_state;

create or replace view public.v_order_line_state with (security_invoker = true) as
select o.order_id,
       o.order_number,
       o.order_date,
       o.supplier_id,
       sup.name as supplier_name,
       o.site_id,
       o.closed_at,
       o.close_reason,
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
  left join (
    select ir.order_id, ir.sku_id, sum(ir.quantity_received) as qty, min(ir.arrival_date) as first_arrival_date
      from public.inventory_records ir
     group by ir.order_id, ir.sku_id
  ) rec on rec.order_id = l.order_id and rec.sku_id = l.sku_id;

grant select on public.v_order_line_state to authenticated, service_role;
