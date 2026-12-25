# Mission controller rules

Last verified: 2026-12-24

These are the numbered rules the mission controller follows when it flies a
mission by itself. Comments in the code and tests refer to them by number,
such as `T8` or `E5`, and call the whole set "THE SPEC".

If you change how a mission flies, change the rule here, the code and its test
together. Never reuse or renumber a rule, or the comments that cite it will
point to the wrong one.

## How it works

The mission controller decides where the drone goes next and when. It never
decides how the drone flies: that is the job of the manual flight system, the
same code that flies the drone when an operator uses the keys. The controller
gives that system one goal at a time through a small set of commands: rise to
a height (`hold_at`), fly to a spot (`fly_to`) and `land`.

- The controller is
  `backend/agent/dronedeck/mission/controller/mission_controller.py`.
- The commands it may use are in
  `backend/agent/dronedeck/mission/controller/flight.py`.
- The states and events are in
  `backend/agent/dronedeck/mission/controller/events.py`.

A normal mission moves through these states. The middle three repeat for each
inspection point:

```
taking off → (transit → arriving → holding) → returning → landing → done
```

"Returning" is skipped if the mission doesn't return to its start. A mission
can also end early as aborted, interrupted or failed. These three and "done"
are the final states. Each step of the controller is called a tick, and there
are ten a second.

## The rules

### Starting

- **S1.** If the drone has no position from the base stations, or the mission
  was already started, `start()` raises `MissionError` and commands nothing.
- **S2.** Otherwise `start()` sends the STARTED event, tells the drone to rise
  to the mission's cruise height, and enters the taking-off state. It then runs
  the controller on its own thread. With `tick_s=0` there is no thread, and the
  caller runs each tick itself, which is how the tests work.

### Each tick

These are checked in order, and the first one that applies ends the tick.

- **T1.** If the mission has already ended, do nothing.
- **T2.** If the operator held a key, stop commanding the drone and end as
  INTERRUPTED. Don't land: the operator is now flying it.
- **T3.** If the drone is landing, landed, stopped or idle and the controller
  didn't ask it to land, something else ended the flight, such as a safety
  guard or the emergency stop. End as ABORTED and name that state. Don't
  command a landing, because the drone is already coming down or stopped.
- **T4.** If a time limit has run out, land (unless the motors are already
  stopped) and end as ABORTED, saying what took too long.
- **T5.** Otherwise, carry out the step for the current state.

If anything unexpected goes wrong during a tick, the controller lands the drone
if it is flying and ends as FAILED. The error never stops the manual flight
system's own loop.

### Takeoff

- **T6.** Takeoff is finished when the drone has reached its height and is
  flying. The controller remembers this spot, sends TAKEOFF_DONE, and heads
  for the first point.
- **T7.** Takeoff has a time limit: the cruise height divided by the climb
  speed, plus `TRANSIT_MARGIN_S`. Without it, a drone that never rises would
  wait forever.

### At each inspection point

- **T8.** Transit: command the flight to the point once. The time limit is the
  straight-line distance, including height, divided by the mission's speed,
  plus `TRANSIT_MARGIN_S`. When the commanded spot reaches the point, send
  POINT_ARRIVED with how far off the drone is.
- **T9.** Arriving: wait until the drone has stayed within `ARRIVE_M` of the
  point for `SETTLE_S` without a break. Drifting out restarts this wait. Only
  sideways distance counts here; the flight system looks after the height.
- **T10.** Arriving may take at most `SETTLE_TIMEOUT_S` in total. Drifting out
  does not restart this limit.
- **T11.** Once the drone has settled, set `current_point_id` first, then send
  HOLD_STARTED.
- **T12.** Hold for the point's full hold time. Drifting during the hold
  neither restarts nor ends it. The flight recording keeps the drift, and the
  safety guards deal with anything dangerous.
- **T13.** When the hold ends, clear `current_point_id`, mark the point as
  completed, then send POINT_COMPLETE. Never skip a point: if one can't be
  reached, the mission ends (T4).

### Ending

- **T14.** If the mission returns to its start, send RETURNING, fly back over
  the takeoff spot with the same limits as T8 to T10, then land. Otherwise land
  straight after the last point. There is no RETURNING event in that case.
- **T15.** When the drone has landed, send LANDED, then DONE. If the motors
  stopped before it landed, end as ABORTED.

### Being told to abort

The session calls `abort(reason)` when the flight has to end early.

- **A1.** If the mission has already ended, do nothing.
- **A2.** Otherwise land if the drone is flying or armed, then end as ABORTED
  with that reason. Don't command a landing if it is already stopped, landing
  or landed.

### Events

The app and the data pipeline rely on these.

- **E1.** Every mission sends exactly one final event (DONE, ABORTED,
  INTERRUPTED or FAILED), and nothing after it.
- **E2.** The state becomes final in the same step that produces the final
  event.
- **E3.** An event carries a point's id if it is POINT_ARRIVED, HOLD_STARTED
  or POINT_COMPLETE, or if it is a final event that happened during transit,
  arriving or holding. All other events carry none.
- **E4.** An event's time is taken from the controller's own clock at the step
  that produced it.
- **E5.** Events are sent with no lock held. If whatever is listening raises an
  error, it is logged and the mission carries on.
- **E6.** The meaning of an event is its kind, its point and its order, not its
  wording. The wording is shown to the operator, though, and
  `test_mission_sim.py` checks some of it, so update that test when you change
  the text.

A mission with two points that returns to its start sends exactly:

```
STARTED, TAKEOFF_DONE,
POINT_ARRIVED P1, HOLD_STARTED P1, POINT_COMPLETE P1,
POINT_ARRIVED P2, HOLD_STARTED P2, POINT_COMPLETE P2,
RETURNING, LANDED, DONE
```

### The current point

Every reading is labelled with `current_point_id`, which is how the data
pipeline knows which equipment a reading belongs to.

- **C1.** It is set only while the drone is holding at a point. A reading taken
  while moving must not carry a point's id, or it would be analysed as if it
  came from the equipment.
- **C2.** Other threads read it ten times a second, so it must be safe to read
  at any moment.

### Threads and battery

- **R1.** The controller runs on its own thread and never sleeps while holding
  a lock. The manual flight system keeps its separate loop of 50 ticks a
  second. Calling `start()` twice raises an error; calling `abort()` twice is
  harmless.
- **R2.** The controller has no battery limit of its own. The safety guard
  lands the drone when the battery is low, and T3 reports it as ABORTED.

## Where the rules don't say

The controller also handles these cases, which the numbered rules don't cover:

| Situation | What happens |
|---|---|
| The flight system refuses the takeoff | The mission ends as FAILED and `start()` raises `MissionError`. |
| No position is known when takeoff finishes | The drone lands and the mission ends as FAILED. |
| `tick()` is called before `start()` | Nothing. |
| `start()` is called after `abort()` | It raises an error and commands nothing. |
| Landing takes a long time | There is no time limit, because the flight system's landing always ends. |

## The four values still to be measured

These are named constants in `mission_controller.py`. They are starting
guesses, not measurements. [Mission lab tests](mission-lab-tests.md) explains
how to replace them.

| Constant | Value | Meaning |
|---|---|---|
| `ARRIVE_M` | 0.10 m | How close counts as "at the point" |
| `SETTLE_S` | 1.0 s | How long the drone must stay that close |
| `SETTLE_TIMEOUT_S` | 10.0 s | The longest it may take to settle |
| `TRANSIT_MARGIN_S` | 5.0 s | Extra time allowed for each flight between points |

## Testing the controller

`backend/agent/tests/mission/test_controller.py` checks each rule on its own.
`test_mission_sim.py`, in the same folder, flies whole missions with a
simulated drone and the real manual flight system. Two habits keep these tests
reliable:

- **Use one clock.** The controller reads time only from the `clock` it is
  given, never from the computer's clock directly. The tests pass in a fake
  clock and set `tick_s=0`, so a long mission takes very little time to test.
- **Import the constants.** No test writes `0.10` or `1.0` itself. When the lab
  measures a new value, the code and tests change together.

## Things to watch out for

- **The controller must never arm the drone, stop the motors or send the
  heartbeat.** The heartbeat is the signal that the desktop app is still open.
  If it stops, the drone lands, and a mission must not get around that.
- **T8's time limit can be short for steep climbs.** It assumes the drone climbs
  at the mission's travel speed, up to 0.20 m/s, but it climbs at 0.15 m/s. For
  a 0.7 m climb at the fastest speed, that is about 4.7 seconds of flying
  against 3.5 seconds allowed. The 5-second margin covers the difference today,
  so check this before lowering `TRANSIT_MARGIN_S`.

## Related

- [Mission controller](mission-controller.txt): how the session starts a
  mission, what is refused before takeoff, and why it was designed this way.
- [Mission lab tests](mission-lab-tests.md): the real flights that check these
  rules and measure the four values.
- [Manual control](../backend/manual-control.txt): the flight system that
  carries out the controller's commands.
- [Data pipeline](../pipeline/data-pipeline.txt): uses `current_point_id` to
  match readings to inspection points.
