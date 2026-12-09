-- CYR-110: the thread of the salon keeps the last 24 hours only.
-- Two layers share one clock, the one of the database: the read policy hides what is older than
-- 24 hours at once (Realtime included), and an hourly pg_cron job deletes it for good.

-- 1. pg_cron, the scheduler. On Supabase it lives in the cron schema and runs the jobs as postgres.
create extension if not exists pg_cron with schema pg_catalog;

-- 2. The purge. Not exposed: only the job (postgres) calls it. Returns the number of rows deleted.
create function private.purge_salon_messages()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.salon_messages
  where created_at < now() - interval '24 hours';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke execute on function private.purge_salon_messages() from public, anon, authenticated;

-- 3. The read window: the same bound as the purge, so a row never shows between 24 hours and the
--    next run of the job. The service role bypasses RLS and still sees everything.
drop policy "salon_messages_select_public" on public.salon_messages;
create policy "salon_messages_select_public"
  on public.salon_messages for select to anon, authenticated
  using (created_at >= now() - interval '24 hours');

-- 4. The job, every hour on the hour. Scheduling by name replaces the job on a replay.
select cron.schedule('purge-salon-messages', '0 * * * *', 'select private.purge_salon_messages()');
