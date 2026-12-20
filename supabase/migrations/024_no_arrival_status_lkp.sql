-- 024_no_arrival_status_lkp.sql  [Dec 20 2026]
-- WHAT: adds the "no arrival yet" alert status to alert_status_lkp (the view v_lead_time_alerts already emits it).
-- WHY:  send-alerts refuses to post when a status has no lookup row, so one such row blocked every Slack alert.
-- ROLLBACK: delete from public.alert_status_lkp where status_code = 'no arrival yet' and no alert_notifications rows use alert_status_id 5.
-- Safe to re-run.
insert into public.alert_status_lkp (status_code, label, description, sort_order)
values ('no arrival yet', 'No arrival yet',
        'No delivery yet from a supplier with no arrived history, and past the new-supplier alert days.', 5)
on conflict (status_code) do nothing;
