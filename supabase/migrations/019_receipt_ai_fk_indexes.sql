-- 019_receipt_ai_fk_indexes.sql
-- WHAT: indexes on three foreign keys in the new receipt tables that the database linter flagged.
-- WHY:  joins and the "who reviewed" lookups would scan whole tables as receipts grow. Additive only, no data or policy change.
-- SOURCE: Supabase advisor check after 017/018, Dec 16 2026 [P7, Dec 2026]

create index if not exists receipt_reviews_read_id_idx on public.receipt_reviews (read_id);
create index if not exists receipt_reviews_reviewed_by_idx on public.receipt_reviews (reviewed_by);
create index if not exists supplier_hints_created_by_idx on public.supplier_hints (created_by);
