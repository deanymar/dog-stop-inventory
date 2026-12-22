-- 026b_product_group_sequence_grant.sql
-- WHAT:   Lets signed-in users (admins) use the id counter of product_group, so an insert can get its id.
-- WHY:    Verified after 026: authenticated had INSERT on product_group but no USAGE on its id sequence,
--         so an admin's add-group would fail with "permission denied for sequence".
-- SOURCE: Dec 21 2026 check of grants on the live database (Claude). Applied to the live database Dec 21 2026.
-- STATUS: Applied Dec 21 2026 (live migration name 026b_product_group_sequence_grant). Verified: authenticated USAGE = true, anon = false.
grant usage, select on sequence public.product_group_product_group_id_seq to authenticated;
