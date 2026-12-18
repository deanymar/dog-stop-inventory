-- WHAT: Phase 7 Slack receipts (PLAN 7). Lets a pending task point at the receipt it is about.
-- WHY: a receipt posted in Slack creates an open task ("review receipt"). Saving the receipt on scan.html closes that task.
-- CHANGES: adds one nullable column, pending_tasks.receipt_id, linked to receipts. Existing tasks are unchanged (the column is empty for them).
-- SAFE TO RUN: additive only. No table is dropped or renamed, and existing RLS on pending_tasks still applies.
alter table public.pending_tasks
  add column if not exists receipt_id bigint references public.receipts(receipt_id);
create index if not exists pending_tasks_receipt_id_idx on public.pending_tasks(receipt_id);
