-- ── is the machine faulty? one verdict per flight ────────────────────────
--
-- The agent's fault model (backend/agent/dronedeck/pipeline/health.py) combines
-- a flight's temperature and pressure findings (pipeline_findings) with its
-- photos' gauge readings and lights (gauge_images, through gauge_batches.flight_id)
-- into ONE verdict. The agent computes it when the last piece arrives — the
-- flight's result uploaded and every photo batch of the flight read — and
-- again whenever either changes; the web and the desktop app only read it.
-- docs/features/pipeline/health.txt.
--
--   state      ok | suspect | fault | insufficient_data
--   evidence   [{source, level, reason}] — one per reading: temperature,
--              pressure, pressure_gauge, system_gauge, lights
--   reasons    the evidence that is not simply ok, worst first
--
-- ONE ROW PER FLIGHT. Computing it again REPLACES the row (it is derived data,
-- always rebuildable from the tables above). Read by every signed-in user, like
-- pipeline_results; written by operators only. anon: nothing. Explicit grants —
-- "a policy without a grant is a 403" (docs/features/supabase/rls-and-grants.txt).
--
-- The rules are PROVISIONAL: the project has no labelled fault runs, so no
-- verdict here has been checked against a real fault.

create table if not exists public.flight_health (
  flight_id       uuid primary key references public.flights (id) on delete cascade,
  session_id      uuid references public.sessions (id) on delete set null,
  state           text not null check (state in ('ok', 'suspect', 'fault', 'insufficient_data')),
  evidence        jsonb not null default '[]'::jsonb,
  reasons         jsonb not null default '[]'::jsonb,
  photo_count     integer not null default 0,           -- photos the verdict rests on
  health_version  text not null,                        -- the rules that made it, e.g. health@1
  computed_at     timestamptz not null default now(),
  uploaded_by     uuid default auth.uid() references public.profiles (id)
);

create index if not exists flight_health_session_idx on public.flight_health (session_id);
create index if not exists flight_health_state_idx on public.flight_health (state);

alter table public.flight_health enable row level security;

drop policy if exists "signed-in read flight health" on public.flight_health;
create policy "signed-in read flight health"
  on public.flight_health for select to authenticated using (true);
drop policy if exists "operators write flight health" on public.flight_health;
create policy "operators write flight health"
  on public.flight_health for insert to authenticated with check (public.is_operator());
drop policy if exists "operators replace flight health" on public.flight_health;
create policy "operators replace flight health"
  on public.flight_health for update to authenticated
  using (public.is_operator()) with check (public.is_operator());

grant select, insert, update on public.flight_health to authenticated;
revoke all on public.flight_health from anon;

-- Verify after applying (from the SQL editor):
--   select count(*) from public.flight_health;
--   select policyname from pg_policies where tablename = 'flight_health';
