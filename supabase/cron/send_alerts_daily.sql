-- supabase/cron/send_alerts_daily.sql   [P6, Dec 13 2026]
-- WHAT:  Runs send-alerts once a day, live mode, with the secret header. Run by hand in the SQL editor, once,
--        AFTER: (1) migration 007 and (2) the send-alerts function is deployed with CRON_SECRET and SLACK_BOT_TOKEN set.
-- NEVER put the secret values in this file or in chat. Store them in Supabase Vault first (Dashboard > Integrations > Vault,
-- or SELECT vault.create_secret('<value>', 'cron_secret', 'send-alerts daily'); and the same for the anon key, named 'anon_key').
-- The cron secret must be the SAME text as the function secret CRON_SECRET.
-- TIME: pg_cron runs in UTC. 14:00 UTC is 8:00 AM Central in winter (CST) and 9:00 AM in summer (CDT). Change it if you want.
-- REPLACE <project-ref> with the project reference from the project URL before running.
-- STATUS: not yet run. pg_cron and pg_net must be enabled (Database > Extensions).

select cron.schedule(
  'send-alerts-daily',
  '0 14 * * *',
  $$
  select net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/send-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'anon_key'),
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);

-- See recent runs:       select * from cron.job_run_details order by start_time desc limit 10;
-- Turn the schedule off: select cron.unschedule('send-alerts-daily');
