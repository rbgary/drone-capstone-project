<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Results is now Report, the mission report on top.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Replay tab sharing the flight page's header (v3 page 15).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It records redesign v3: the flight page and the temperature/pressure chart.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #10 and PR #9; nothing in it changed.
-->

# Playback

Last verified: 2026-12-24 (against the code; the app wasn't run)

Playback lets you watch any recorded flight again on the room map: yours or a
teammate's, flown from any computer. It shows what was recorded on the flight. It is
never a simulation.

## Status

| Part | Status |
|---|---|
| Playing a flight from this computer or from Supabase | Working |
| Uploading each flight's plan and control data for playback | Working |
| Playback on the website | Not built. The data is online, but the website has no room map |

## How it works

### Opening a flight

| From | You get |
|---|---|
| **Flights › All flights · everyone** | Every flight, with filters for who flew it and for Auto or Manual. **Play back** opens the player |
| **Flights › Sessions · this computer**, then a session and a flight | The flight's page, with two tabs: **Report** and **Replay** |

The Report tab has the mission report, then the gauge photos and the sensor findings for
each inspection point. The Replay tab is the same player as in All flights.

The list shows each flight once and says where it is: "On this computer", with whether
it has been uploaded, or "In Supabase". It shows up to 300 of the newest flights.

### The player

- **The map** (2-D or 3-D) shows the plan as it was flown, the path the drone really
  took, and the drone at the chosen moment. A Manual flight has no plan, so only its
  path is shown.
- **The controls** are Play, Pause, Start, one second back or forward, the speed (0.5×
  to 8×) and a time slider with marks where something happened.
- **At this moment** shows the readings: height, speed, distance from the target,
  battery, temperature, pressure, heading, what the flight controller was doing, and
  which keys were held.
- **The events** say what happened in words, such as "took off" or "base stations lost
  for 4.7 s". Click one to jump to it.
- **The temperature and pressure chart** covers the whole flight, with the time at each
  point shaded.

Full screen keeps all of these except the chart.

### Where the data comes from

If the flight's files are on this computer, playback uses them. That's instant, works
offline, and is ready as soon as the drone lands. Otherwise it reads the flight from
Supabase.

| What | On this computer | In Supabase |
|---|---|---|
| Sensor readings, 10 per second | `flights/<day>/flight_<id>_*.csv` | `telemetry` |
| What the flight controller was doing | `flights/<day>/trace_<id>.csv` | `flight_traces` |
| The plan as flown | `sessions/<session>/missions/<flight id>.json` | `flight_plans` |

Both sources go through the same code, so a flight looks the same from either one.

After each flight, the agent uploads the plan and the controller data through the same
queue as everything else. Older flights are added to the queue when the agent starts.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/playback.py` | Finds a flight, reads it from either source, and lists flights |
| `backend/agent/dronedeck/sync/flight_playback.py` | Uploads the plan and the controller data |
| `backend/supabase/migrations/20261011000019_flight_playback.sql` | The two tables for them |
| `desktop/src/pages/sessions/Playback.tsx` | The player |
| `desktop/src/pages/sessions/AllFlights.tsx` | The list of all flights |
| `desktop/src/pages/flights/FlightPage.tsx` | The flight's page with its two tabs |
| `desktop/src/pages/sessions/TempPressure.tsx` | The temperature and pressure chart |
| `desktop/src/pages/control/auto/plan/trail.ts` | Splits the path into measured and estimated parts |

The app uses `GET /history/flights` and `GET /history/flights/{id}/playback`.

## Why it's built this way

**It plays recordings, not simulations.** The problems worth watching again come from
the room: a lost base station, drift, or an operator's keys. A simulation would only
show what a perfect drone does with the plan.

**This computer's files come first.** An operator can watch a flight right after
landing, without waiting for the upload.

**Nothing is drawn where nothing was received.** If readings were lost, the drone
disappears from the map for that time. Where no base station was heard, the path is
dashed amber.

**The slider and the mission report use the same clock.** Both count seconds from the
first recorded row, so a time in the report is the same moment on the slider.

**The list's filters last only until the app closes.** If they were remembered longer,
flights could be missing from the list the next day without any explanation.

## Things to watch out for

- **Don't add keyboard shortcuts to playback.** The flight keys work on every page: L
  lands the drone, and the arrows and W, A, S, D fly it in Manual. Playback only uses
  buttons, lists and the slider, whose keys never reach the drone.
- **Don't put tabs with arrow keys here either.** `Tabs.tsx` moves with the arrow keys
  without stopping them from reaching the flight controls.
- **Supabase returns at most 1,000 rows at a time**, so every read has to ask for more
  pages. Playback stops at one hour of flight (36,000 rows) and says so.
- **Uploaded plans and controller data are never changed.** Sending them again has no
  effect. Supabase refuses a plan for a flight that another account flew, and the agent
  then gives up on it.
- **Work out the height error from the two saved readings.** One of Supabase's number
  formats drops the last digits, which made the report differ slightly between the two
  sources.
- **Use `z_m` for the height, never `stateEstimate.z`.** `z_m` is the height above the
  floor at takeoff.
- **Amber needs a dark outline on a light background.** By itself it is too faint to
  see.
- **A flight id comes from outside, so it's checked before any file is opened.** Only
  letters, numbers, `-` and `_` are allowed.

## Testing a change

- `tests/test_playback.py` and `tests/test_playback_cloud.py` in `backend/agent`. The
  second one checks that both sources give the same result.
- `backend/supabase/checks/playback_check.py` checks the upload and the access rules
  against a local Supabase.
- The layout test page has three Playback sections. See
  [Pages and windows](pages-and-windows.md#testing-a-change).

## Related

- [Mission controller](../missions/mission-controller.md): the mission report, and the
  clock it shares with playback.
- [Fault verdict](../pipeline/health.md): the verdicts in the Report tab.
- [Auto mode](auto-control.md): the room map that playback draws on.
- [Pages and windows](pages-and-windows.md): the Flights page.
- [Data pipeline](../pipeline/data-pipeline.md): finds the same flight files in the same
  way.
- [Session history](../backend/session-history.md): the list of sessions and their
  flights.
- [Flight tuning](../backend/flight-tuning.md#the-flight-trace): the trace that playback
  replays.
- [Offline sync](../backend/offline-sync.md): the upload queue.
- [Data model](../supabase/data-model.md): the tables that playback reads.
- [Layout rules](../../design/layout.md): the window sizes that the player must fit.
