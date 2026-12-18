-- supabase/cron/morning_tasks_hourly.sql   [P7, Dec 17 2026]
-- Runs every hour. It calls morning-tasks ONLY when the current hour in app_settings.business_timezone equals
-- app_settings.alert_send_hour, the same hour as the alerts (set on the dashboard). So the time changes from the dashboard, no code change.
-- RUN ONCE, in the SQL Editor, AFTER morning-tasks is deployed.
-- Secrets stay in Vault (cron_secret, anon_key). Nothing secret is written here.
-- To turn it off:  select cron.unschedule('morning-tasks-hourly');

select cron.schedule(
  'morning-tasks-hourly',
  '0 * * * *',
  $job$
  do $$
  begin
    if extract(hour from (now() at time zone (select business_timezone from public.app_settings where app_settings_id = 1)))::int =
       (select alert_send_hour from public.app_settings where app_settings_id = 1) then
      perform net.http_post(
        url := 'https://mksihwrogjvvldttlovv.supabase.co/functions/v1/morning-tasks',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'anon_key'),
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      );
    end if;
  end $$;
  $job$
);
