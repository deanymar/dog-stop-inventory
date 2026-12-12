-- 003_purchaser_read_usage_events.sql
-- WHAT:   Purchasers get read-only access to usage_events.
-- WHY:    Security review F2 [P6, Dec 2026]. usage_events had policies for admin and site_staff only, so a purchaser saw
--         no usage and every stock-on-hand number (computed in the browser, D11) was overstated for them.
--         Read-only on purpose: purchasers could not log usage before, and this does not give them that.
-- SOURCE: Supabase security review, artifact #2 (policies). Written by Claude, reviewed and run by Dean.
-- STATUS: Run Dec 11 2026. Policy exists. Purchaser dashboard numbers not yet checked with a real purchaser login.

drop policy if exists purchaser_read_usage_events on public.usage_events;
create policy purchaser_read_usage_events
  on public.usage_events
  for select
  to authenticated
  using ((select private.has_role('purchaser')));

-- ROLLBACK: drop policy if exists purchaser_read_usage_events on public.usage_events;
