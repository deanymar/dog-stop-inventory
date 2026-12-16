-- 016 (Dec 15 2026, approved by Dean): a pending task can carry the supplier and the order date, so Log order opens
-- with the whole top of the order filled in (order number, supplier, destination, order date).
-- What it changes: adds two optional columns to pending_tasks: supplier_id (a link to suppliers, so the ID is stored,
-- never the name) and order_date (a date). Existing tasks keep empty values in both. No rows change.
alter table public.pending_tasks add column if not exists supplier_id bigint references public.suppliers(supplier_id), add column if not exists order_date date;
