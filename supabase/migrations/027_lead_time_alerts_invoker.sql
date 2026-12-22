-- 027_lead_time_alerts_invoker.sql  [Dec 21 2026]
-- WHAT: makes public.v_lead_time_alerts run with the caller's rights (security_invoker) instead of its creator's.
-- WHY:  Supabase advisor flags it as SECURITY DEFINER. Today any signed-in user who can read the view sees every
--       alert, including supplier names, bypassing the row-level rules on orders, order_lines, sites and suppliers.
--       The other views it is built from already run as the caller, so this is the only one that needs the change.
-- EFFECT: admin and purchaser see the same rows as before. site_staff see only orders on their assigned sites,
--       and no supplier-based alert rows because they have no read rule on suppliers.
-- NO DATA OR STRUCTURE CHANGE: a view option only. Safe to re-run.
-- ROLLBACK: alter view public.v_lead_time_alerts set (security_invoker = false);
alter view public.v_lead_time_alerts set (security_invoker = true);
