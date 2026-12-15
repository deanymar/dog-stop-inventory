-- cleanup_qa_data.sql   [P7, Dec 13 2026]
-- WHAT: removes everything seed_qa_data.sql created, and nothing else. Safe to run twice.
-- Order matters: log rows and deliveries first, then lines, orders, and the QA suppliers, SKUs and sites.
delete from public.alert_notifications where order_id in (select order_id from public.orders where order_number like 'QA-%');
delete from public.inventory_records where order_id in (select order_id from public.orders where order_number like 'QA-%');
delete from public.order_lines where order_id in (select order_id from public.orders where order_number like 'QA-%');
delete from public.orders where order_number like 'QA-%';
delete from public.usage_events where site_id in (select site_id from public.sites where site_code like 'qa-s%');
delete from public.sku_baseline_overrides where sku_id in (select sku_id from public.skus where sku_code like 'QA-SKU-%');
delete from public.skus where sku_code like 'QA-SKU-%';
delete from public.suppliers where name like 'QA Supplier %';
delete from public.sites where site_code like 'qa-s%';
