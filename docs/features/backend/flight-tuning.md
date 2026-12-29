# Flight tuning and the flight trace

Last verified: 2026-12-24 (against the code; nothing was flown)

Before a manual flight or a mission, the agent adjusts a few of the drone's own control
settings, and puts most of them back afterwards. It also records a **trace**: what was
asked for and what the drone did, 10 times a second. The trace is the first thing to
read when a flight goes wrong.

## Status

Working. The values are a starting point taken from two flights on the old drone, and
haven't been checked on the current one. They didn't make flying on the barometer
steady, and no tuning will. See
[Why the barometer can't be tuned](#why-the-barometer-cant-be-tuned).

## How it works

### What is changed

| Flights | Setting | Change |
|---|---|---|
| Manual flights and missions | `stabilizer.controller` | Set to 1 (PID), and restarted |
| Manual flights and missions | `posCtlPid.thrustBase` | Set to 48,500 |
| Without base stations | `velCtlPid.vzKp` | 40% of the drone's own value |
| Without base stations | `velCtlPid.vzKi` | 30% |
| Without base stations | `posCtlPid.zKp` | 75% |
| Without base stations | `posCtlPid.zKi` | 50% |

The percentages are taken from whatever the drone reports, so newer firmware never gets
a number that was meant for an older one. After the flight the original values are
written back, **except the controller, which stays on PID**. The hover test uses none of
these settings. All of this is in the
drone's temporary memory, so switching it off also restores the defaults.

### Restarting the controller

The controller builds up corrections as it flies. The firmware only clears them when the
controller **type** changes, not when the motors stop. After a crash, those corrections
would carry into the next takeoff, which is why a drone could fly oddly until it was
switched off.

So before each flight, on the ground, the agent sets a different controller type, waits
0.15 seconds, and sets PID again. It then reads the setting back for up to 2 seconds. If
the drone doesn't confirm PID, the flight is refused.

### The flight trace

The file is `flights/<date>/trace_<id>.csv` in the agent's data folder. The id is the
first eight characters of the flight's id. Each row holds:

- the keys held, and the state of the flight
- the target point, and how far the drone was from it (`drift_m`)
- the position, height, speed and tilt that the drone reported
- the drone's own height target, and the barometer's height
- thrust, the four motors and the battery
- the base stations received, and the drone's estimate of its error
- the tuning that was in use

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/flight/tuning.py` | The settings, and how they're applied and restored |
| `backend/agent/dronedeck/flight/link.py` | Applies them before a flight and restores them after |
| `backend/agent/dronedeck/telemetry/trace.py` | Writes the trace |

## Why it's built this way

**Manual flights and missions always use PID.** The lab drone was once found running
Mellinger, a controller that needs an excellent position and ignores every gain listed
here. All the tuning before that had changed nothing. The agent selects Mellinger itself
each time it connects (`_configure` in `flight/core.py`), because it followed a target
height better in early tests. At first the agent also put the old controller back after
each flight, which meant that every flight handed the drone back to Mellinger. Now PID
stays on until the next connection.

**The base thrust is 48,500.** The firmware assumes that a drone hovers at 36,000. Ours
averaged about 49,000, and the controller overshot while it searched for the difference.

**The lower gains reduce how much the drone reacts to noise.** Sitting still with its
motors off, the drone reported vertical speeds of 0.5 to 0.8 m/s in both directions. The
normal gain turns that straight into thrust. In those flights about 15% of readings had
a motor at zero or at full power, and a motor at its limit can't also keep the drone
from spinning.

### Why the barometer can't be tuned

Three flights with the lowered gains were still unsteady: 30–47% of the motor readings
were at zero or full, and one flight flipped. The height reading drifted by 0.2 to 0.43
m over three seconds on the floor. No gain that holds a height can ignore that.

Holding the height from the agent instead was tried in simulation, and never flown:

| Simulated case | Result |
|---|---|
| Hover thrust known exactly, real sensor noise | swings of 0.2 m each way |
| Hover thrust wrong by 3%, as after a minute of battery use | swings of 0.6 m |
| Hover thrust wrong by 6% | 1.5–2 m away from the target |
| Detecting the takeoff from the barometer | noticed 0.8 s late, and climbed to 5 m |

Readings reach the agent too slowly for this. What does make the drone steady is base
stations, or a Flow deck v2, which measures height with a laser.

## Things to watch out for

- **The hover test normally flies on Mellinger, not PID.** Connecting selects Mellinger,
  and the hover test doesn't change it. If a manual flight or a mission has already flown
  on the same connection, the hover test uses PID instead. Keep this in mind when
  comparing a hover test with other flights.
- **Setting the controller to the type it already has does nothing.** It has to change
  to another type and back.
- **Always confirm the controller after restarting it.** The other type used is
  Mellinger, so a lost second command would leave the drone on exactly the wrong one.
- **Read a setting before changing it.** If the firmware doesn't have it, or refuses the
  change, the agent logs that and carries on with the others.
- **Write each value in the setting's own type.** A decimal setting can report "2", and
  must still accept 1.5.
- **Don't rely on disarming to clear anything.** On the old drone's firmware, the arm
  and disarm command was silently ignored. This hasn't been checked on the current
  firmware.
- **The settings are applied before the height sensor is switched**, so the floor is
  read under the same gains that the flight will use.

## Testing a change

`tests/test_tuning.py` in `backend/agent` covers applying, restarting, confirming and
restoring. To judge new values, compare traces of flights that used the same sensor.

## Related

- [Flight status](flight-status.md): how to tell a good flight from a bad one, and what
  is still open.
- [Manual control](manual-control.md): the agent's half of smooth flying.
- [Flight safety](flight-safety.md): the guard, whose tilt limits were tested on these
  traces.
- [Playback](../desktop/mission-playback.md): replays a flight from its trace.
