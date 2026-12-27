<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #10 and PR #9; nothing in it changed.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). The motor lock after a landing is explained and fixed in code
(manual.py), and flown once on 11/20 without locking.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It notes that the landing in flight/manual.py
is no longer locked, so the motor-lock finding can now be worked on.
-->

# Mission controller

Last verified: 2026-12-24 (against the code; nothing was flown)

The mission controller flies a saved mission. This doc explains what happens between
pressing Start and landing: what can stop a mission from starting, which part of the
agent does what, and what is saved. The exact rules the controller follows are in
[Mission controller rules](mission-controller-rules.md).

## Status

**Working, but not fully tested on the real drone.** The controller passes its tests
with a simulated drone. Two real missions are on record, on 2026-10-05 and
2026-11-20. The planned [lab tests](mission-lab-tests.md) haven't been recorded as
done, and four of the controller's values are still guesses.

## How it works

### Who does what

| Part | Its job |
|---|---|
| Session (`session.py`) | Checks that the mission may start, prepares the plan, starts the motors and saves the plan |
| Mission controller | Decides where the drone goes next, and when |
| Manual flight system (`flight/manual.py`) | Decides how the drone gets there. It is the same code that flies in Manual mode |
| Safety guard (`safety/flight_guard.py`) | Watches the flight, and lands the drone or stops the motors if something is wrong |

### From Start to landing

1. The app calls `POST /session/mission`, which runs `Session.run_mission`.
2. The session looks for any reason not to fly. If it finds one, it refuses, and
   nothing moves.
3. It prepares [the plan that will fly](floor-plans.md#the-plan-that-will-fly): the
   saved plan, moved to where the drone is and adjusted to fit.
4. It saves a copy of that plan with the flight, then starts the motors.
5. The guard starts watching, using the room's own boundary instead of the 4 m × 4 m
   square that Manual mode uses.
6. The mission controller takes over. It gives the manual flight system one goal at a
   time: rise (`hold_at`), fly to a point (`fly_to`), and `land`.
7. While the drone holds at a point, every reading is labelled with that point's id.

The controller reports events as it goes, such as "P1 complete — flying to P2". The
app shows them in its Command log, so each message also says what comes next.

### What stops a mission from starting

`Session.mission_blockers` makes a list of every reason, and `GET
/missions/{id}/blockers` returns it. ⑤ Fly shows the whole list with what to do about
each one. Start checks the same list and refuses with the first reason.

| Reason | What to do |
|---|---|
| The session isn't ready, or the area hasn't been confirmed as clear | Start the session and confirm the area |
| The app isn't in Auto mode | Switch to Auto |
| The checks found that the drone doesn't know where it is | Measure the position (② Position), then run the checks again |
| The drone has locked its motors, or is holding them after a crash | Press Reset drone |
| No position is being reported | Measure the position (② Position) |
| The mission can't be read, a point can't be made to fit, or the plan isn't safe from where the drone is | Change the plan, or move the drone |
| The battery can't cover the estimated flight time | Fit a charged battery or shorten the mission |

If no position is being reported, the list stops there, because the plan and battery
can't be checked without one. There is also a check that the controller's code is
finished (`BUILT`). It is, so this one no longer appears.

### If the motors don't start

The guard also catches a flight where nothing is really happening. If the drone
reports that it is locked, or all four motors still read zero 1.5 seconds after
starting, the flight ends with "The motors did not start".

### What is saved

| What | Where |
|---|---|
| Readings, with a `point_id` column | The flight's CSV file, then the `telemetry` table online |
| A detailed record of how the drone was controlled (the trace) | Beside the CSV file |
| The plan that was flown, and any points that were moved | `sessions/<session id>/missions/<flight id>.json` |
| The start and end of the mission | The [audit trail](../backend/audit-trail.md) |

The flight's name is `mission:<mission id>@r<revision>`.

### The mission report

```
dronedeck mission-report --flight <flight id>
```

For each point, this shows how long the drone took to arrive and settle, how far it
drifted while holding, its height error, and why it stopped if it didn't finish. It
also suggests figures for the controller's four guessed values, but never changes
them. [Mission lab tests](mission-lab-tests.md) explains how to use it. The report
finds a flight's files in the same way as the data pipeline, through
`pipeline/sources.py`.

### Flying from the terminal

`dronedeck mission --id <mission id>` checks a mission and flies it. Add `--dry-run`
to only check it. It differs from the app in two important ways:

- It moves the plan to the drone, but **doesn't move points that don't fit**. It
  refuses instead.
- It doesn't save the trace or the plan, so the mission report can't read the flight.

Use the app for any flight you want to measure.

### Main files

All in `backend/agent/dronedeck/`, except the tests.

| File | What it does |
|---|---|
| `mission/controller/mission_controller.py` | The mission controller |
| `mission/controller/flight.py` | The only flight commands the controller may use |
| `mission/controller/events.py` | The states and events |
| `mission/review.py` | The mission report |
| `session.py` | `run_mission`, the list of blockers, and the current point |
| `flight/manual.py` | `fly_to`, `hold_at` and `land` |
| `sync/cloud.py` | Uploads the readings with their point ids |
| `backend/agent/tests/sim_drone.py` | The simulated drone used by the tests |

## Why it's built this way

**There is only one way of flying.** An earlier version flew missions with the
drone's built-in "go to" command, which had none of the tuning done for Manual mode.
Missions now use the manual flight system. `fly_to` only moves the spot the drone is
aiming for, with the same limits, and slows down before a point so it doesn't
overshoot.

**The operator's keys always win.** Any flight key ends the mission as interrupted and
hands over control. The drone isn't landed, because the operator is now flying it. The
desktop app doesn't send movement keys during a mission yet, though: see
[Pages and windows](../desktop/pages-and-windows.md#status).

**The app must stay connected.** The controller never sends the signal that shows the
app is still open. If that signal stops, the drone lands, even during a mission.

**Everything is checked before the motors start.** Refusing on the ground is safer than
stopping in the air. `test_session_missions.py` checks that a refused mission never
touches the motors.

**All the reasons are shown together.** The app used to say "started" and then nothing
happened. Because Start and the app use the same list, they can't disagree.

**The motor lock is checked before every mission.** On 2026-10-05 the drone locked its
motors after landing. The next three missions were reported as started and landed, but
the drone never moved.

**Events are queued, then sent in order.** An early version sent them as they happened
in different threads. An "aborted" event could then arrive before the "point complete"
that came first.

**The report plans time the same way as the planner.** Each leg takes the longer of the
sideways flight at the mission's speed and the change in height at 0.15 m/s. Before
this, every leg of a slow mission looked late.

**Uploads continue without the point id if they have to.** If the online database
doesn't have the `point_id` column, the readings are sent without it. Otherwise one
flight would block every upload behind it. The CSV file always keeps the ids.

## Things to watch out for

- **Label readings only while holding.** A reading taken while moving must not have a
  point id, or the data pipeline will treat it as a reading of the equipment.
- **The controller must only use the commands in `flight.py`.** It must never start or
  stop the motors, or send the app's signal. `test_boundaries.py` checks that the manual
  flight system provides these commands.
- **An emergency stop still locks the drone.** This is on purpose. Press Reset drone to
  clear it. A normal landing used to lock it too, because the motor-stop command was the
  last one the drone received. That was fixed on 2026-11-20 and confirmed with a real
  mission. [Manual control](../backend/manual-control.md) has the details.
- **Moving a base station isn't detected.** The plan's positions would then refer to
  different places in the room.
- **The estimated flight time may be too short.** In simulation, a three-point mission
  took 1.7 seconds longer than estimated, or 1.2 seconds without returning to the start.
  The battery check depends on this estimate.
- **The settling time is written in two places.** `estimated_duration_s` in `mission.py`
  has its own copy of `SETTLE_S`. Change both together.
- **Arriving only counts sideways distance.** The manual flight system looks after the
  height. The report shows the height error separately.

## Testing a change

From `backend/agent`, run `pytest tests/mission tests/test_sim_drone.py`. No drone is
needed.

| Test file | What it checks |
|---|---|
| `test_controller.py` | Each numbered rule |
| `test_mission_sim.py` | Whole missions with the simulated drone, including steady drift, a gust, a stalled drone, the operator taking over and an emergency stop |
| `test_session_missions.py`, `test_blockers.py` | Starting a mission, and every reason to refuse |
| `test_stamping.py` | The point ids on readings |
| `test_review.py` | The mission report |

GitHub runs the agent's whole test suite on Linux, Windows and Mac for every pull
request that changes `backend/agent/`. Passing doesn't replace a real flight: the
simulated drone's delay in following commands is a guess.

## Related

- [Mission controller rules](mission-controller-rules.md): the numbered rules for each
  step of a mission.
- [Mission lab tests](mission-lab-tests.md): the real flights still to do.
- [Floor plans](floor-plans.md): the rooms and missions, and how the plan is adjusted.
- [Manual control](../backend/manual-control.md): the flight system that carries out
  the controller's commands.
- [Sessions and modes](../backend/sessions-and-modes.md): how a session starts, and
  what Auto and Manual allow.
- [Flight safety](../backend/flight-safety.md): the checks before a flight and the
  guard during it.
- [Audit trail](../backend/audit-trail.md): records the start and the end of each
  mission.
- [Auto mode](../desktop/auto-control.md): the screens for starting and following a
  mission.
- [Data pipeline](../pipeline/data-pipeline.md): uses the point ids to give each point
  a verdict.
- [Playback](../desktop/mission-playback.md): shows the mission report beside a
  recorded flight.
