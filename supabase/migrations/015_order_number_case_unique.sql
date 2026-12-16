-- 015 (Dec 15 2026, QA E4): stops two orders from the same supplier whose numbers differ only in
-- capital letters or spaces at the ends (LOGQA-001 and logqa-001 for the same supplier).
-- What it changes: adds one unique index on (upper(trim(order_number)), supplier_id).
-- The exact-text rule on (order_number, supplier_id) stays. No rows are changed.
create unique index if not exists orders_number_upper_supplier_uq on public.orders (upper(btrim(order_number)), supplier_id);
