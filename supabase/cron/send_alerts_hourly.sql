-- supabase/cron/send_alerts_hourly.sql   [P7, Dec 13 2026]
-- REPLACES send_alerts_daily.sql. Runs every hour. It calls send-alerts ONLY when the current Central-time hour equals
-- app_settings.alert_send_hour, which the admin sets on the dashboard. So the send time can change without touching the schedule.
-- WHY hourly and not a fixed UTC time: pg_cron runs in UTC, and a fixed UTC time moves by an hour when daylight saving changes.
-- [Dec 14 2026] The hour is now checked in app_settings.business_timezone (migration 011), no longer a hardcoded Central.
-- RUN ONCE, in the SQL Editor, AFTER migration 008 and send-alerts v13 are deployed.
-- The secrets stay in Vault (cron_secret, anon_key). Nothing secret is written in this file.
-- To turn it off:  select cron.unschedule('send-alerts-hourly');

-- (The daily job is already gone. To re-run this file, cron.schedule below simply replaces the hourly job of the same name.)

select cron.schedule(
  'send-alerts-hourly',
  '0 * * * *',
  $job$
  do $$
  begin
    if extract(hour from (now() at time zone (select business_timezone from public.app_settings where app_settings_id = 1)))::int =
       (select alert_send_hour from public.app_settings where app_settings_id = 1) then
      perform net.http_post(
        url := 'https://mksihwrogjvvldttlovv.supabase.co/functions/v1/send-alerts',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'anon_key'),
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
        ),
        body := '{}'::jsonb
      );
    end if;
  end $$;
  $job$
);

-- Check:  select jobname, schedule, active from cron.job;
-- Runs:   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
