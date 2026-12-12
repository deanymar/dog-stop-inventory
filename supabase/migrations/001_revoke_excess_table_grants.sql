-- 001_revoke_excess_table_grants.sql
-- WHAT:   Removes TRUNCATE / REFERENCES / TRIGGER / MAINTAIN from anon and authenticated on every table in
--         schema public, and stops new tables in public from getting them (default privileges).
-- WHY:    Security review F9 + F11 [P6, Dec 2026]. The app never needs those powers. RLS does not limit
--         TRUNCATE, so an extra grant is risk with no benefit. Normal select/insert/update/delete are untouched.
-- SOURCE: Supabase security review, artifact #3 (grants + default privileges). Written by Claude, reviewed and run by Dean.
-- STATUS: Run Dec 11 2026. Verified: no TRUNCATE/REFERENCES/TRIGGER/MAINTAIN left for anon/authenticated on
--         public tables; pg_default_acl for role postgres in schema public no longer lists anon or authenticated.
-- NOTE:   New tables in public now get NO default grants for authenticated. Every new-table migration must grant what it
--         needs, e.g. `grant select, insert, update, delete on public.new_table to authenticated;` plus RLS policies.

revoke truncate, references, trigger, maintain
  on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from authenticated;

-- ROLLBACK (only if something unexpectedly breaks):
--   grant truncate, references, trigger, maintain on all tables in schema public to authenticated;
