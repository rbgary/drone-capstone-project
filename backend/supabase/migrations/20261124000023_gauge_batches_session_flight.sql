-- This file was created on 11/24/2026 with the assistance of Claude Code in VS Code
-- (Claude Opus 5.5, Anthropic, 2026). It links a batch of gauge photos to the session
-- and the flight it was taken after, so photos uploaded on Control stay with their mission.

-- ── gauge_batches: which session and flight the photos belong to ─────────
--
-- After a mission lands, the desktop's Control page asks the operator to
-- photograph the gauges they inspected and upload them (docs/features/
-- pipeline/gauge.md, "Photos are required after a flight"). The batch is created by the
-- agent and now records the session and the flight it followed. Both are
-- null for a batch uploaded on its own (the web's flow, or by hand).
--
-- NO FOREIGN KEYS, deliberately. A session's id is made on the laptop and
-- its flight's row reaches Supabase later, from the agent's outbox
-- (docs/features/backend/offline-sync.txt). Photos uploaded straight after
-- landing can arrive BEFORE their flight row; a foreign key would refuse
-- the batch, and the agent would retry it forever. The ids are matched on
-- read instead.
--
-- VERIFY after applying (the first returns 2 rows, the second 1):
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'gauge_batches'
--      and column_name in ('session_id', 'flight_id');
--   select indexname from pg_indexes where indexname = 'gauge_batches_session_idx';

alter table public.gauge_batches
  add column if not exists session_id uuid,
  add column if not exists flight_id  uuid;

create index if not exists gauge_batches_session_idx
  on public.gauge_batches (session_id, created_at);
create index if not exists gauge_batches_flight_idx
  on public.gauge_batches (flight_id);
