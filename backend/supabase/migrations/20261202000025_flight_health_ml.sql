-- ── the learned fault model's answer, beside the rules' verdict ──────────
--
-- Migration 20261201000024 made flight_health: the RULES' verdict per flight.
-- The agent now also runs a LEARNED model (a gradient-boosted tree classifier,
-- backend/agent/dronedeck/pipeline/faultml.py) on the same readings, when it
-- runs the rules — i.e. when a flight's data is up and its photos are read.
-- Its answer is stored in these columns of the same row and NEVER replaces
-- `state`: the rules remain the verdict. docs/features/pipeline/health.txt, section 8.
--
-- *** The shipped model was trained on SYNTHETIC flights (the project has no
-- labelled faults), so ml_trained_on says 'synthetic' and every reader should
-- show it. *** Computing a flight again replaces the row, these columns too.
--
-- All nullable: a row from before this migration, or one made while the model
-- could not load, has no learned answer.

alter table public.flight_health
  add column if not exists ml_probability double precision
    check (ml_probability is null or (ml_probability >= 0 and ml_probability <= 1)),
  add column if not exists ml_state       text
    check (ml_state is null or ml_state in ('faulty', 'healthy')),
  add column if not exists ml_model       text,    -- name@version, e.g. fault-ml@2026-12-02-synthetic
  add column if not exists ml_trained_on  text,    -- 'synthetic' until real labelled flights exist
  add column if not exists ml_features    jsonb;   -- the five numbers it was given; null = missing

-- Verify after applying (from the SQL editor):
--   select column_name from information_schema.columns
--    where table_name = 'flight_health' and column_name like 'ml_%';
