-- This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
-- (Claude Opus 5.5, Anthropic, 2026). A finding's peak and sentence_template, so the web and
-- the desktop app can say its temperatures in the unit the reader chose.

-- ── pipeline_findings in any unit ─────────────────────────────────────────
--
-- A finding's sentence is written by the agent with its temperatures in the
-- flight's own unit: "read 2.4 °C above … (1.6 °C on average …)". A reader
-- who chose °F saw a °F chart beside a °C sentence. Rewriting the numbers in
-- the text is not safe — they are DIFFERENCES (× 9/5, never + 32), and
-- finding numbers inside words breaks the day the words change.
--
-- So pipeline version 5 (backend/agent/dronedeck/pipeline/contracts.py
-- Finding) sends two more things per finding:
--
--   peak               the "at its peak" figure, signed, in `unit` (delta,
--                      already here, is the "on average" one)
--   sentence_template  the sentence with those two figures left as {peak}
--                      and {delta}, for the page to fill in its reader's unit.
--                      A pressure finding has no placeholders.
--
-- Both are nullable: findings from pipeline version 4 and earlier have
-- neither, and the page shows their sentence as written.
--
-- AN AGENT MAY RUN BEFORE THIS IS APPLIED. It sends both columns, PostgREST
-- refuses the batch (PGRST204), and the agent sends the findings again
-- without them (sync/cloud.py NEW_FINDING_COLUMNS) — nothing waits, the
-- sentence reaches the web as before. Apply this, then reprocess on each
-- laptop (`dronedeck process --all`) to send the new columns for old flights.
--
-- Migrations are only added to; 20261009000016 is never edited. No new
-- grants or policies: the table's existing ones cover new columns.

alter table public.pipeline_findings add column if not exists peak double precision;
alter table public.pipeline_findings add column if not exists sentence_template text;

comment on column public.pipeline_findings.peak is
  'The largest departure, signed, in unit — the sentence''s "at its peak" figure. Null before pipeline version 5.';
comment on column public.pipeline_findings.sentence_template is
  'sentence with its temperatures as {peak} and {delta} (|peak|, |delta|: differences in unit), to fill in the reader''s unit. Null before pipeline version 5.';
