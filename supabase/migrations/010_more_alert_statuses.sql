-- 010_more_alert_statuses.sql   [P7, Dec 13 2026]
-- WHAT:  Two more alert statuses in alert_status_lkp, produced by v_lead_time_alerts:
--        'long overdue'    = still in transit, and more than 14 days past baseline + grace. (Same lines alert as before, labelled harder.)
--        'partial overdue' = the first delivery came, some line received less than ordered, and the time since the ORDER date is past baseline + grace.
--                            (New alerts: an order that arrived on time but is still short.)
-- UNCHANGED: 'arrived late' (first delivery later than baseline + grace) and 'in transit overdue'. Closed orders are still left out.
--            Priority when several apply: arrived late, then partial overdue.
-- ORDER: run before or after deploying send-alerts with the new Slack labels; either order works.
-- ROLLBACK: re-run the view from 008 section 5, then: delete from public.alert_status_lkp where status_code in ('long overdue','partial overdue')
--           (only if no alert_notifications row uses them).

insert into public.alert_status_lkp (status_code, label, description, sort_order) values
  ('partial overdue', 'Partial overdue', 'Arrived, but some lines are short and the rest is past baseline plus grace days.', 3),
  ('long overdue',    'Long overdue',    'Not arrived and more than 14 days past baseline plus grace days.',                 4)
on conflict (status_code) do nothing;

create or replace view public.v_lead_time_alerts with (security_invoker = true) as
WITH base AS (
  SELECT s.order_id,
         o.order_number,
         s.sku_id,
         k.sku_code,
         s.supplier_id,
         sup.name AS supplier_name,
         s.first_arrival_date,
         s.lead_time_days,
         (CURRENT_DATE - s.order_date) AS waiting_days,
         (s.first_arrival_date IS NOT NULL AND COALESCE(s.quantity_received, 0) < ol.quantity_ordered) AS is_short,
         b.baseline_days,
         settings.alert_grace_days
    FROM v_order_line_status s
    JOIN v_sku_baseline b ON b.order_id = s.order_id AND b.sku_id = s.sku_id AND NOT b.supplier_id IS DISTINCT FROM s.supplier_id
    JOIN orders o ON o.order_id = s.order_id
    JOIN skus k ON k.sku_id = s.sku_id
    JOIN suppliers sup ON sup.supplier_id = s.supplier_id
    JOIN order_lines ol ON ol.order_id = s.order_id AND ol.sku_id = s.sku_id
    CROSS JOIN app_settings settings
   WHERE b.baseline_days IS NOT NULL
     AND o.closed_at IS NULL
), classified AS (
  SELECT base.*,
         CASE
           WHEN first_arrival_date IS NULL THEN
             CASE
               WHEN waiting_days::numeric > baseline_days + alert_grace_days + 14 THEN 'long overdue'
               WHEN waiting_days::numeric > baseline_days + alert_grace_days      THEN 'in transit overdue'
             END
           WHEN lead_time_days::numeric > baseline_days + alert_grace_days THEN 'arrived late'
           WHEN is_short AND waiting_days::numeric > baseline_days + alert_grace_days THEN 'partial overdue'
         END AS alert_status,
         CASE
           WHEN first_arrival_date IS NULL THEN waiting_days
           WHEN lead_time_days::numeric > baseline_days + alert_grace_days THEN lead_time_days
           WHEN is_short THEN waiting_days
           ELSE lead_time_days
         END AS days
    FROM base
)
SELECT order_id,
       order_number,
       sku_id,
       sku_code,
       supplier_id,
       supplier_name,
       days,
       baseline_days,
       days::numeric - baseline_days AS days_over,
       alert_status
  FROM classified
 WHERE alert_status IS NOT NULL;

grant select on public.v_lead_time_alerts to authenticated, service_role;
