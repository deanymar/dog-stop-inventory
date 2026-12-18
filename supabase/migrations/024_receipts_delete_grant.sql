-- WHAT: lets signed-in users delete rows from receipts (the table permission only).
-- WHY: the Delete button on Scan receipt's waiting list failed with "permission denied for table receipts". The row rules
--      (admin_all_receipts, purchaser_manage_receipts) already limit deletes to admin and purchaser, so this grant alone changes nothing for site staff.
-- CHANGES: one grant. No table, column or policy is changed.
-- APPROVED by Dean (Dec 17 2026) and applied to the live database the same day.
grant delete on public.receipts to authenticated;
