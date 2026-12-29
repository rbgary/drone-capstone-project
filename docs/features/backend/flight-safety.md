<!--
This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the new positioning readiness rule: an
extra station in view but not yet measured no longer blocks a settled position.
-->

# Flight safety

Last verified: 2026-12-24 (against the code; nothing was flown)

This doc covers the checks that run before a flight, the guard that watches during one,
and how the base stations are measured. **Read it before changing anything that flies.**

The most important lesson behind it is a crash on 2026-09-16. The drone took off, flew
sideways and hit a wall, because it had no idea where it was. The checks had passed by
reading stored information about the base stations, while the drone was receiving no
signal from any of them.

## Status

| Part | Status |
|---|---|
| Checks and guard | Working, and used on real flights |
| Tilt and full-thrust limits | Tested by replaying 97 recorded flights |
| Riding out a short signal gap | Working in tests. The 3.0 s and 2.0 s limits were reasoned out, not measured |
| Low battery warning | Working, but the 3.40 V limit in flight is a first estimate from three short flights. No flight on record has run the battery down to it |
| Two base stations | The team flies with two. The measurements in this doc were made with one, except where it says otherwise |

## How it works

### The checks before a flight

Starting a session runs these steps in order, in both Auto and Manual. The app shows
each result as it arrives.

| Check | What it looks at | If it isn't right |
|---|---|---|
| Drone identified | The drone answered, and gave its hardware id (`cf-…`) | The session can't start |
| Live telemetry | Readings are arriving, 10 times a second | **Blocks** |
| Motors unlocked | Whether the drone is holding its motors after a crash (`supervisor.info`). A crash is cleared by asking the drone to recover | **Blocks** if the drone won't release them |
| Battery | Whether the drone's firmware agrees to fly (`sys.canfly`). The voltage and the estimated flying time are only shown | **Blocks** |
| Positioning deck | Whether the Lighthouse deck is detected (`deck.bcLighthouse4`) | Warns |
| Base stations | At least one usable station, and a position error under 5 cm | Warns |
| Position settled | x, y and z have each stayed within 2 cm, for up to 15 s | Warns |

A warning in the last three means that the drone can't hold a position. The person
standing next to it decides whether to fly anyway, and the session is then
**unassisted**:

- Auto is refused, because a mission or the hover test would fly blind.
- Manual holds its height using the air pressure sensor (the barometer), and can't hold
  its place. See [Manual control](manual-control.md#flying-without-base-stations).
- The operator has to confirm separately that they're flying by eye.
- The guards that need a position are off.

A base station is **usable** when the drone is receiving it, has read its calibration,
and has its place stored. All three are needed. One usable station is enough. To insist
on two in a particular room, set `DRONEDECK_MIN_STATIONS=2` before starting the agent.

Once the area is confirmed, the operator can also run the **Battery & motor test**. The
drone's firmware spins each motor alone, then all four together to see how far the
battery drops. Both results come from the firmware.

### The guard during a flight

The guard checks every reading while the drone flies, in Auto and in Manual. It either
lands the drone or stops the motors.

| What went wrong | Limit | What it does |
|---|---|---|
| No readings from the drone | 2.0 s (0.5 s, plus 1.5 s of waiting) | Land |
| The drone reports that it tumbled | at once | Stop |
| Tilted too far | over 90° at once, or over 60° for 0.3 s | Stop |
| Full thrust | 65,000 or more (of 65,535) for 2 s | Land |
| Position lost | no position, moving faster than 2.0 m/s, more than 0.30 m below the floor or 0.50 m above the height limit, or an error over 50 cm | Stop |
| No base station received | 0.5 s, or up to 3.0 s while the drone's own error estimate stays under 20 cm | Land |
| Battery low | the firmware says so (`pm.state` 3 or 4), or under 3.10 V for 1 s | Land, and end the session |
| Outside the fence | the room's boundary for a mission, otherwise a square 2.0 m each way from the room's origin | Land |
| Drifting (hover test only) | over 0.30 m from where it took off at once, or over 0.25 m from the target height for 1 s | Land |
| Motors not spinning | the drone is locked, or all four motors still read 0 after 1.5 s | End the flight |

In an unassisted flight only the missing readings, tumble, tilt, thrust, battery and
motor rules apply. The others read a position, and without base stations that position
is noise.

When the guard ends a flight, the reason is saved with the flight and in the
[audit trail](audit-trail.md). The operator must then press Retry, which runs the checks
again. See [Sessions and modes](sessions-and-modes.md#after-a-flight-ends-badly).

### When the position can be trusted

Three limits use the drone's own estimate of its error. They get looser as the cost of
stopping gets higher:

| Used for | Limit |
|---|---|
| Starting a flight | 5 cm |
| Treating the reading as a real place: flying to it, showing the drone on the map, "I'm here" | 10 cm |
| Continuing to fly without a signal | 20 cm |

`flight_guard.position_trusted` applies the middle one. The rest of the agent asks for a
position through `Session.position()`, which gives none when it isn't trusted.

### The low battery warning

`safety/battery_monitor.py` warns the operator before the battery becomes a problem. It
only reports, and never lands the drone.

| Motors | Warns under | Clears above |
|---|---|---|
| Off | 30% (3.57 V) | 35% |
| On | 3.40 V | 3.45 V |

The battery has to stay under the limit for 3 seconds. The percentage is a straight line
from 3.30 V (0%) to 4.20 V (100%), which is only a rough guide for this kind of battery.
It is read with the motors off and kept during the flight. The app shows one message
when the battery becomes low.

### Measuring the base stations

The drone works out its position from the light of the base stations, so it has to know
where each one is. That is called the geometry. It is stored on the drone and survives a
power cycle.

There are four ways to measure it. In all of them the drone sits on the floor or is
carried by hand, and no motor spins.

| Method | When to use it |
|---|---|
| ② Position in the app | The normal way. One record, with the drone where it will start |
| `dronedeck geometry --quick` | The same thing from a terminal |
| `dronedeck geometry`, one station received | Two records: one at the origin, and one a measured distance forward (1 m, or `--distance`) |
| `dronedeck geometry`, two stations received | Bitcraze's full method: the origin, a measured distance forward, four places on the floor, and six around the space, including up in the air. Every record needs both stations |

Add `--dry-run` to see the result without storing it, or `--countdown` when both hands
are holding the drone. The spot where the drone sits for the first record becomes (0, 0,
0), and the way it faces becomes the room's forward direction.

`dronedeck stations` shows what the drone receives, live, while someone moves or powers
a station. A station's own light only says that the station is running, not that the
drone can see it.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/flight/checks.py` | The checks, and the battery and motor test |
| `backend/agent/dronedeck/flight/supervisor.py` | Reads whether the drone is locked or crashed, and asks it to recover |
| `backend/agent/dronedeck/safety/flight_guard.py` | The guard, and when a position can be trusted |
| `backend/agent/dronedeck/safety/battery_monitor.py` | The low battery warning |
| `backend/agent/dronedeck/flight/control.py` | Ends a hover test when the guard says so |
| `backend/agent/dronedeck/flight/geometry.py` | Measures where the base stations are |

## Why it's built this way

**A missing position warns, and doesn't block.** The person standing over the drone can
see things that the agent can't. What matters is that the drone is never told it can
hold a position when it can't.

**A lost position stops the motors, and most other faults land.** A landing steers by
the position. Without one, there's nothing to steer by, and the drone could fly into
something on the way down.

**The firmware decides whether the battery can fly.** An earlier version refused below a
guessed 3.70 V and turned away flights that the drone would have allowed. The agent's
3.10 V limit is only a backstop for firmware that never reports a low battery. Lowering
it would gain a few seconds at most, because the voltage falls fast below about 3.2 V
and an unassisted landing takes about four seconds.

**There are two battery warnings because voltage drops under load.** A battery at 64–74%
on the ground read 3.40–3.50 V while hovering, which the ground scale would call 11–22%.
With a single 30% limit, the warning appeared four seconds after takeoff.

**The guard measures the tilt itself.** On 2026-09-30 a drone flipped and lay on its
side with its motors at full power for 24 seconds before the firmware reported a tumble.
In 97 recorded flights, normal flying never went past 48.4°, and every flight that these
limits would have stopped was a real crash.

**Full thrust lands the drone, but doesn't predict a crash.** Most flips go from level
to past 60° within one reading, too fast for anything on this side of the radio. Two
seconds at full thrust means that the drone can't hold itself up. Four of the 97 flights
did that, and two of those later flipped.

**A short loss of signal doesn't end a flight.** The drone can keep estimating its
position from its motion sensors for a while, and it reports how sure it is. One flight
was landed after half a second without a station, while it was holding its place to
within 1.7 cm. The signal was back 0.2 seconds later. With one station, the drone's own
tilt can block the light.

**Missing readings don't mean that the drone is in trouble.** The agent can't see the
drone, but its commands may still be arriving. While it can't see, no other guard acts,
because old readings say nothing about now.

**An extra station that isn't measured yet doesn't block a flight.** The drone ignores a
station it has no place for, so it can't make the position worse. Before this rule, a
second station coming in and out of view kept turning the Continue button off.

**With one record, the station that stands upright is the right answer.** The deck's
four sensors give two possible answers that are mirror images of each other. The wrong
one makes a room where forward is backward, and puts the station upside down. If neither
answer stands upright, the agent refuses and the two-record method is needed.

## Things to watch out for

- **`lighthouse.bsAvailable` is stored information, not a signal.** On the day of the
  crash it listed four stations while `bsReceive` listed none. Only count stations that
  are received, calibrated and placed. For the same reason, choose how to measure from
  what is received, never from what is stored.
- **Measure again whenever a station is moved, nudged or turned, or the drone changes
  room.** Old geometry gives no error. With both stations received and the drone sitting
  still, the position jumped 21 cm in a tenth of a second and wandered 33 cm in ten
  seconds. The hold, the fence and the guard all trust that position.
- **Never wait a fixed time after resetting the position estimate.** It keeps moving for
  seconds. Reading it too early once gave a floor height that was 0.14 m wrong. Wait
  until it has settled in x, y **and** z. An older check looked only at height, and
  missed a drone whose sideways position was wandering.
- **Lighthouse height 0 isn't the floor.** The floor has measured anywhere from 0.85 to
  1.40 m in the same room. The floor is recorded at takeoff, and heights are measured
  from it.
- **Losing the radio completely drops the drone.** The firmware levels the drone
  after half a second and cuts the motors after about 2. Nothing in the agent can change
  that. If only the readings are lost, the landing command still arrives, and the drone
  finishes the landing on its own.
- **Read `supervisor.info` before starting the motors.** After a tumble the drone holds
  every motor at zero. One flight "flew" for 19 seconds without a single motor turning.
- **Call `send_notify_setpoint_stop()` before using the high-level commander.**
  Otherwise `takeoff()` reports success and the motors stay at 0.
- **The first reading may not include the battery.** Readings arrive in several separate
  groups, so the battery check waits for a fresh one.
- **When the deck isn't detected, say only that.** "No base station signal" was true,
  but for a week it sent people to check stations that were working. The message now
  says to switch the drone off, press the deck down, and switch it on.
- **This drone has nothing to fall back on.** There's no flow deck or distance sensor.
  When its only station is hidden, the sideways position is a guess that has been
  measured running away at about 1 m/s. A second station is the best improvement
  available, and needs no code.
- **A connection that's already open hasn't been checked.**
  [Standby](sessions-and-modes.md#standby) keeps the drone connected between sessions. A
  session that takes over the connection still runs every check.

## Testing a change

In `backend/agent`:

- `tests/test_checks.py` and `tests/test_flight_guard.py` cover every rule here.
  `TestCrashCutoff` covers the tilt and thrust limits.
- `tests/test_battery_monitor.py`, `tests/test_geometry.py` and
  `tests/test_position_stages.py` cover the warning and the measuring.
- With a drone, `dronedeck check` runs every check and never spins a motor.

## Related

- [Sessions and modes](sessions-and-modes.md): when the checks run, and what happens
  after the guard ends a flight.
- [Manual control](manual-control.md): how the drone flies with and without a position.
- [Telemetry stream](telemetry-stream.md): the readings that the checks and the guard
  use.
- [Flight status](flight-status.md): what has been proven on the real drone.
- [Flight tuning](flight-tuning.md): the flight recordings that the tilt and thrust limits
  were tested on.
- [Audit trail](audit-trail.md): records each time the guard acts.
- [Setting up a drone](../desktop/setup.md): the steps from a signal to a position.
- [Auto mode](../desktop/auto-control.md): ② Position measures the stations, and the map
  shows the drone only when its position is trusted.
- [Mission controller](../missions/mission-controller.md): gives the guard the room's
  boundary as its fence.
- [Floor plans](../missions/floor-plans.md): how that boundary is drawn.
- [Architecture](../architecture.md): why the agent, and nothing else, flies the drone.
