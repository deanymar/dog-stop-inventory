-- 021_reader_service_grants.sql
-- WHAT: table permissions for the read-receipt Edge Function (it runs as service_role).
-- WHY:  the function got "permission denied for table receipts" when it looked up a receipt. Row security does not apply to
--       service_role, but table permissions do. Only what the reader uses is granted: read and update receipts, log each read,
--       read prices, save learned item matches. Anonymous and signed-in users are not changed here.
-- SOURCE: read-receipt function log, Dec 16 2026 ("receipt lookup failed: permission denied for table receipts") [P7, Dec 2026].
--         Dean approved Dec 16 2026.

grant select, update on public.receipts to service_role;
grant insert, select on public.receipt_reads to service_role;
grant select on public.ai_prices to service_role;
grant select, insert, update on public.item_aliases to service_role;
