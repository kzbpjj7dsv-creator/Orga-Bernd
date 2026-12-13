-- Arbeitsphase-Timer im Hintergrund: Die App trägt die kommenden Phasenwechsel ein,
-- der Server schickt sie als Push (auch wenn das iPhone gesperrt ist). Prüfung jede Minute.
create table if not exists timer_pushes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  due_at timestamptz not null,
  title text not null,
  body text not null,
  created_at timestamptz default now()
);
create index if not exists timer_pushes_due on timer_pushes (due_at);
alter table timer_pushes enable row level security;
drop policy if exists "eigene Daten" on timer_pushes;
create policy "eigene Daten" on timer_pushes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on timer_pushes to authenticated;

-- Ruft die Push-Funktion nur auf, wenn wirklich ein Phasenwechsel fällig ist (sonst kostet es nichts)
select cron.unschedule('bernd-timer') where exists (select 1 from cron.job where jobname = 'bernd-timer');
select cron.schedule('bernd-timer', '* * * * *', $$
  select net.http_post(
    url := 'https://dpuwdgqqcstjitrcfnmg.supabase.co/functions/v1/bernd-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-bernd-secret', (select value from public.app_secrets where key = 'cron_secret')),
    body := '{"timer":true}'::jsonb,
    timeout_milliseconds := 30000)
  where exists (select 1 from public.timer_pushes where due_at <= now() + interval '20 seconds')
$$);
