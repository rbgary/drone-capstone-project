# Flight status

Last verified: 2026-12-24 (against the code and the flight log; nothing was flown)

This doc says how well the drone flies today: what has been proven on the real drone,
what is still open, and what the team learned on the way. The readings behind it are in
`docs/flight-log.txt`, which is the lab journal.

## Status

**The drone flies in both Manual and Auto with base stations.** The first mission was
flown on 2026-10-05: a 1 m square in 62 seconds. The team has since made many flights
with two base stations. Their dates and measurements aren't in the flight log.

### The lab drone

| Item | Value |
|---|---|
| Hardware id | `cf-002d00263234511236373639`, in use since 2026-10-01 |
| Firmware | Bitcraze 2025.12.1 (revision `0x252b4134`), with the [drone_wifi app](../desktop/drone-wifi.md) |
| Positioning | A Lighthouse deck, fitted **on top** of the drone |
| Not fitted | The AI deck (removed 2026-11-15), a flow deck, a distance sensor |

The previous drone, `cf-002f002a3334471239333335`, is a spare. Many measurements in
these docs were made on it.

### Proven on the real drone

- Holding a position: within 2 cm during a whole climb, using one base station.
- Holding the height when the keys are released.
- Starting with one base station. The position settles to 1.3–1.8 cm.
- Flying a mission from start to landing.
- Recovering from a crash without switching the drone off, and Reset drone.
- Landing without locking the motors (2026-11-20).

### Still open

| Question | What is known |
|---|---|
| How much spare thrust does the drone have? | The old drone needed about 81% of full thrust to hover, with the AI deck fitted. That leaves little for turning or for a gust. It hasn't been measured on this drone, or without the AI deck |
| Do the tuning values suit this drone? | They were chosen from the old one. See [Flight tuning](flight-tuning.md) |
| Are the signal-loss limits right? | 3.0 s without a base station and 2.0 s without readings were reasoned out, not measured. Flight recordings now include the drone's error estimate, so a real case can be checked |
| Does the deck keep its software? | The new drone's Lighthouse deck lost its software once, when the battery was unplugged. Whether it happens again hasn't been recorded |
| How well does it fly with two stations? | The team reports that it works. No measurements are on record |

### Limits that code can't fix

- **Losing the radio completely drops the drone.** The firmware cuts the motors after
  about 2 seconds.
- **One base station has no backup.** If something blocks its light, the drone can only
  guess its sideways position. A second station fixes this.
- **Without base stations the drone can't hold still.** The height wanders by tens of
  centimetres, and it drifts sideways.

## How it works

### Telling how a flight was flown

Every manual flight and mission leaves a trace: a recording of what was asked for and
what the drone did, 10 times a second. Read its `tuning` column first.

| In the `tuning` column | Meaning |
|---|---|
| `velCtlPid.vzKp` was lowered | The flight used the barometer. It says nothing about how the drone holds a position |
| No lowered gains | The flight used base stations |

Then compare `target_height_m` with `stateEstimate.z`, and `target_x_m` with
`stateEstimate.x`. [Flight tuning](flight-tuning.md#the-flight-trace) describes the
other columns.

### What good and bad flights look like

Two flights by the same drone, three hours apart:

| | With a base station | On the barometer |
|---|---|---|
| Distance from the target point | under 2 cm | no target point |
| Asking for more than full thrust | never | 46% of readings |
| Motors at zero in the air | never | 17% of readings |

On the barometer, the drone was chasing an error that didn't exist. Its height reading
moved by 72 cm while the target stayed still. With a base station, a separate
measurement on the same day moved by 1.3 cm.

Of 76 recorded flights on the old drone, 50 ended tilted past 60°, which is a crash.
Every manual flight between 2026-09-23 and 2026-09-30 was on the barometer, because that
drone's Lighthouse deck had been mounted upside down underneath it.

## Things to watch out for

These lessons each cost lab time.

- **Read the trace before guessing.** The height problem was found in one look at
  columns that were already being recorded. Every guess made before that was wrong.
- **Check which sensor flew before judging a change.** Five barometer flights in a row
  once gave five opinions about position-holding code that had never run.
- **Don't tune the height gains to hide barometer noise.** The target was steady and the
  sensor was wrong. Tuning around a bad reading hides the fault.
- **Don't reverse the keys to fix a wrong direction.** The base stations' stored
  positions were wrong, not the keys. Measure them again.
- **Manual flying is the foundation for missions.** Both use the same code, so a
  workaround added for Manual also affects flights that nobody is steering.
- **Read the reason when the drone refuses to fly.** A drone with a nearly full 4.15 V
  battery was sent to the charger, when it was really locked after a crash.
- **Rebuild the desktop app after changing the agent.** The installed app contains its
  own copy, which doesn't change until it's rebuilt. An old copy behaves like a hardware
  fault. See [Desktop app](../desktop/desktop-app.md).
- **The Lighthouse deck goes on top.** Underneath, its sensors face the floor and see no
  light. Decks are only detected when the drone is switched on.

## Related

- [Flight safety](flight-safety.md): the checks and the guard, with the reasons for each
  limit.
- [Manual control](manual-control.md): how the drone is flown.
- [Flight tuning](flight-tuning.md): the settings changed for each flight, and the
  trace.
- [Mission lab tests](../missions/mission-lab-tests.md): the tests planned for missions.
- [The drone_wifi firmware app](../desktop/drone-wifi.md): what is added to the drone's
  firmware.
