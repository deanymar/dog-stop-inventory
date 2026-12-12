-- 006_optional_indexes_and_unique_supplier_name.sql
-- WHAT:   (a) lookup indexes on foreign-key / filter columns; (b) a unique rule on lower(suppliers.name).
-- WHY:    Security review F32 + F30 [P6, Dec 2026]. (a) is speed for when data grows. (b) the README says supplier
--         names are unique but the database did not enforce it, which would split lead-time history across duplicates.
-- SOURCE: Supabase security review, artifact #9 (constraints, indexes). Written by Claude, for Dean to review and run.
-- STATUS: Run Dec 11 2026 (Dean reported running everything, no errors). Index list in pg_indexes not re-queried.
--         Safe to run twice (if not exists).
-- BEFORE (b): this must return no rows, otherwise merge the duplicate suppliers in the app first:
--   select lower(name), count(*) from public.suppliers group by 1 having count(*) > 1;
--   (Dean's check on Dec 11 2026 returned no rows.)

create index if not exists inventory_records_order_sku_idx on public.inventory_records (order_id, sku_id);
create index if not exists usage_events_site_sku_time_idx  on public.usage_events (site_id, sku_id, created_at);
create index if not exists orders_site_idx                 on public.orders (site_id);
create index if not exists orders_supplier_idx             on public.orders (supplier_id);
create index if not exists order_lines_sku_idx             on public.order_lines (sku_id);

create unique index if not exists suppliers_name_lower_uq on public.suppliers (lower(name));

-- ROLLBACK: drop index if exists <each index name above>;
