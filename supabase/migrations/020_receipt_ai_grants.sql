-- 020_receipt_ai_grants.sql
-- WHAT: table permissions for signed-in users on the receipt tables. Migration 017 turned on row security but granted nothing,
--       so every scan insert failed with "permission denied for table receipts".
-- WHY:  the row rules (RLS) still decide which rows each role can see or change. These grants only open the door; they do not widen
--       any role's rows. Only what the app uses now is granted: receipts (scan upload and approval), item_aliases (learned matches),
--       receipt_reads (spend on the Claude API page). Anonymous users get nothing.
-- SOURCE: live error on Scan receipt, Dec 16 2026 ("permission denied for table receipts") [P7, Dec 2026]. Dean approved Dec 16 2026.

grant select, insert, update on public.receipts to authenticated;
grant select, insert, update on public.item_aliases to authenticated;
grant select on public.receipt_reads to authenticated;
