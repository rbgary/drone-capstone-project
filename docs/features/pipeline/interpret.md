<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records a finding's peak and sentence_template (pipeline v5).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3.
-->

# Turning events into findings

Last verified: 2026-12-24

The third and last stage of the [data pipeline](data-pipeline.md). It takes each
event from the [classify stage](classify.md), decides how serious it is, and
describes it in one sentence. The result is called a *finding*.

It also gives every inspection point a verdict.

## Status

Finished and in use. Findings appear in the desktop app and on the website.

The severity levels are **provisional**. They are multiples of how much a normal
flight varies, not measurements of a real fault. No heat-source flights will be
flown (decided 2026-12-05), so this will stay provisional.

## How it works

The interpreter is `FindingInterpreter` in
`backend/agent/dronedeck/pipeline/stages/interpret/findings.py`. In saved results
it appears as `findings@1`.

### Severity

Severity depends on the event's peak, compared with the smallest difference that
counts as an event:

| Severity | Peak | Temperature | Pressure |
|---|---|---|---|
| `info` (shown as "Slight") | Any event | 0.8 °C | 0.2 hPa |
| `warning` | At least 2 times the smallest | 1.6 °C | 0.4 hPa |
| `critical` | At least 5 times the smallest | 4.0 °C | 1.0 hPa |

Being cooler than expected counts the same as being warmer. These figures are for
flights. [Sessions](session.md) start from a higher temperature limit.

A pressure event with no measured height is never more than `info`, because
climbing would look the same.

### Verdicts

Every inspection point gets one verdict:

| Verdict | When |
|---|---|
| `anomaly` | A finding of `warning` or `critical` happened at the point |
| `normal` | The readings were checked and nothing serious was found. Slight findings are listed |
| `insufficient_data` | There were no usable readings, or they couldn't be checked. The reason is given |

### What a finding contains

- A severity, a title and one sentence saying when, where, how much and for how
  long.
- `delta`, the average difference, and `peak`, the largest.
- `sentence_template`, the same sentence with `{peak}` and `{delta}` in place of
  the two temperatures. An app fills these in using the reader's unit. For
  pressure the template is the same as the sentence.
- An ID based on the flight, the signal, and the first and last reading.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/pipeline/stages/interpret/findings.py` | Severity, sentences and verdicts |
| `backend/agent/dronedeck/pipeline/stages/interpret/labels.py` | A simpler interpreter for a classifier that gives a label but no events. Not used at the moment |
| `backend/agent/tests/pipeline/test_interpret.py` | Tests |
| `desktop/src/pages/control/DataPipeline.tsx` | Shows the findings in the desktop app |
| `desktop/src/lib/os-notify.ts` | Sends a computer notification when a flight has a `warning` or `critical` finding |

## Why it's built this way

- **Sentences come from fixed templates, not a language model.** Every number is
  exact, the wording can be tested, and nothing is made up.
- **Only sensor readings can create a finding.** Photos are read separately and
  never change one. The two are combined later, in the
  [fault verdict](health.md).
- **Finding IDs stay the same when a flight is processed again.** The new finding
  replaces the old one instead of adding a copy, and nobody is notified twice.
- **Very large noise comparisons are put into words.** Beyond 100 times the noise,
  the sentence says "far beyond its noise". A very steady sensor once produced
  "436×", which means little to a reader.

## Things to watch out for

- **The smallest difference must be converted as a difference.** 0.8 °C is
  1.44 °F, not 33.44 °F. The same applies when filling in a template.
- **Every inspection point needs exactly one verdict, in order.** The pipeline
  rejects an interpreter that skips one.
- **A value exactly on a limit counts as reaching it**, in either unit. A tiny
  tolerance in the code allows for rounding.

## Related

- [Data pipeline](data-pipeline.md): how the stages fit together.
- [Classify](classify.md): finds the events and sets the smallest difference that
  counts.
- [Results on the website](results.md): uploads the findings, shows them and sends
  notifications.
- [Session processing](session.md): uses the same interpreter, with wording for a
  drone on the ground.
- [Calibration](calibrate.md): could check the severity levels against a real heat
  source.
- [Fault verdict](health.md): uses the severity of each finding.
- [Stage rules](stage-rules.md): the rules every stage follows.
- [Auto mode](../desktop/auto-control.md): where operators see findings after a
  mission.
