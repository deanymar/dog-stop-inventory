-- 002_dashboard_functions_authenticated_only.sql
-- WHAT:   The three dashboard_* functions can be run by signed-in users only (not PUBLIC / anon).
-- WHY:    Security review F5 [P6, Dec 2026]. They had a null ACL, which means PUBLIC may execute. Anon could not read
--         data through them, but there is no reason to leave them callable. The date range is still unbounded (F5,
--         open) and the functions may be unused (F7, open: README D11 says the browser computes totals).
-- SOURCE: Supabase security review, artifact #4 (functions). Written by Claude, reviewed and run by Dean.
-- STATUS: Run Dec 11 2026. Success; per-function ACL not re-queried afterwards.
-- NOTE:   Loops over the real signatures so this file does not guess argument lists.

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('dashboard_series','dashboard_top_skus','dashboard_weekly_usage')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;

-- ROLLBACK: grant execute on function public.<name>(<args>) to public;   -- repeat per function
