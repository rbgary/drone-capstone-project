This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records a finding's peak and sentence_template (pipeline v5).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3.

================================================================================
INTERPRET — findings@1: each event judged, put into words, pinned to its point
Last verified: 2026-12-02 on redesign/desktop-v3 — DataPipeline.tsx re-read after its text trims: the findings under the verdicts unchanged; announceFindings unchanged. Before that, 2026-11-19 on docs/no-camera (main 540114c) — re-read against desktop/src/pages/control/DataPipeline.tsx after 6dfe230 (no camera wording left). Before that, 2026-11-15 on feat/no-camera — contract v3: no frames on a
finding; tests/pipeline/test_interpret.py passing. Before that, 2026-10-09
against docs/pipeline-v2 — tests/pipeline/
test_interpret.py, the end-to-end test of a warm patch on the fixture flight.
SOURCE: backend/agent/dronedeck/pipeline/stages/interpret/findings.py
================================================================================

--------------------------------------------------------------------------------
STATUS  (Last verified: 2026-11-15)
--------------------------------------------------------------------------------
  agent     BUILT — findings@1; labels@3 kept, for a classifier with
            a label and no events; a session's findings are said for the
            ground
  desktop   BUILT — the findings under the verdicts (DataPipeline.tsx), and an
            OS notification when a job finishes with a warning or worse
  REMOVED   2026-11-15 (contract v3): the frames attached to a finding, and
            its image support (supports / contradicts / cannot tell)
  NOT BUILT severities measured on a real heat source (PROVISIONAL until the
            hand-warmer flights — `dronedeck calibrate`, calibrate.txt)

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
"What this means at a particular point" (the owner). Every event becomes a
FINDING: a severity, a title, and one sentence with when, where, how much and
for how long. Since 2026-12-05 (pipeline v5) it also carries `peak` (the "at
its peak" figure, signed, in its unit; `delta` is "on average") and
`sentence_template`: the same sentence from the same code (findings.py
_sentence, template=True) with those two temperatures left as {peak} and
{delta}. An app fills them in its reader's unit — they are differences, so ×
9/5 or × 5/9 — and filled in the finding's own unit the template IS the
sentence (tests/pipeline/test_interpret.py holds that). A pressure finding's
template is its sentence: hPa either way. Every inspection point gets a
verdict: anomaly when a warning-or-worse finding overlaps its readings,
normal when it was analysed and nothing did, insufficient data otherwise.

--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/pipeline/stages/interpret/findings.py   FindingInterpreter
backend/agent/dronedeck/pipeline/stages/interpret/labels.py     LabelInterpreter
backend/agent/tests/pipeline/test_interpret.py
desktop/src/pages/control/DataPipeline.tsx     the findings on the desktop
desktop/src/lib/os-notify.ts                   the OS notification

--------------------------------------------------------------------------------
3. DECISIONS
--------------------------------------------------------------------------------
• SEVERITY ON THE PEAK, AGAINST THE MEASURED MINIMUM the classifier reports in
  its features: info = an event (beyond any normal flight's wander); warning
  ≥ 2×; critical ≥ 5× (1.6 / 4.0 °C, 0.4 / 1.0 hPa). PROVISIONAL. Cooler
  counts like warmer. A pressure event with no measured height is at most
  info — a climb would look the same.
• WORDS FROM TEMPLATES, numbers exact — no LLM. Past 100× the noise it says
  "far beyond its noise" (a 0.009 °C-noise sensor made a 4 °C patch "436×").
• THE TELEMETRY DECIDES (the owner). A finding rests on the readings alone.
  Until 2026-11-15 the camera's frames within ±1 s were attached and could
  "support" it; the drone carries no camera now, and a hand-taken photo's
  verdict stays its own, never a finding's.
• DETERMINISTIC FINDING IDS (uuid5 of flight, signal, start, end): processing
  a flight again replaces a finding instead of duplicating it — and never
  re-notifies.

--------------------------------------------------------------------------------
4. INVARIANTS
--------------------------------------------------------------------------------
• Exactly one verdict per inspection point, in order (the runner breaks an
  interpreter that skips one).
• A °F flight's minimum is a difference: 0.8 °C is 1.44 °F, never 33.44.
• An exact severity boundary counts as reached in either unit (1e-9).
• A point never reached is insufficient data, and says why.

--------------------------------------------------------------------------------
5. RELATED
--------------------------------------------------------------------------------
depends-on        data-pipeline.md
                  the contract (Finding, InterpretResult) and the runner
depends-on        classify.txt
                  its events and the minimums in its features
consumed-by       results.txt
                  findings are uploaded, shown and notified
consumed-by       session.txt
                  the words for a session's ground findings
consumed-by       calibrate.txt
                  WARNING_FACTOR and CRITICAL_FACTOR, measured
consumed-by       health.txt
                  the findings' severities and events are two of the five readings of the fault verdict
