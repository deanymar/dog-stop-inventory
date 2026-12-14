-- 007_alert_lines_sent.sql
-- WHAT:   Adds one function, alert_lines_sent(), that returns the order and SKU ids of every lead-time alert line
--         already posted to Slack (rows in alert_notifications).
-- WHY:    The dashboard hides an "arrived late" alert once it was posted. alert_notifications is admins-only (RLS),
--         and purchasers and site staff also look at the dashboard, so the function gives them only the two ids.
-- SAFETY: SECURITY DEFINER runs as the owner, so RLS on alert_notifications is bypassed on purpose. The function
--         returns only order_id and sku_id, never recipients, Slack text or errors. Only signed-in users may run it.
-- ORDER:  Run this BEFORE merging the index.html change (how-we-work: database first, then website).
-- STATUS: Written Dec 13 2026, not yet run. Check alert_notifications exists (PROMPTS G2) before running.

create or replace function public.alert_lines_sent()
returns table (order_id bigint, sku_id bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct n.order_id, n.sku_id
  from public.alert_notifications as n;
$$;

revoke execute on function public.alert_lines_sent() from public, anon;
grant execute on function public.alert_lines_sent() to authenticated;
