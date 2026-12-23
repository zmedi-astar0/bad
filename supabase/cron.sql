-- نفّذه مرة واحدة بعد نشر الدالة. استبدل PROJECT_REF و CRON_SECRET.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('purge-sessions', '*/5 * * * *', $$
  select net.http_post(url := 'https://PROJECT_REF.supabase.co/functions/v1/cleanup-sessions',
    headers := '{"x-cron-secret":"CRON_SECRET"}'::jsonb);
$$);
