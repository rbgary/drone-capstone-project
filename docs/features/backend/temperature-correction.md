<!--
This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It corrects three lines against the code after PR #9: who passes a heat-bias model, where the cooling ramp lives, and the thermal-test command.
-->

# Temperature correction

Last verified: 2026-12-24 (against the code; nothing was measured)

The drone's temperature sensor sits on the same board as its processor and motor
drivers, so it reads the room **plus** the drone's own heat. This code removes that
heat, to give the temperature of the room.

## Status

| Part | Status |
|---|---|
| Basic correction | Working. The previous team measured an average error of 0.12 °F against a 72 °F reference |
| Cooling after takeoff | On for every flight. Fitted on two flights in one room, and not confirmed on another |
| Warm-up after switching on | Used only by the bench test. Fitted on one run, and needs a second to confirm it |
| Heat from the motors | Written, but has no values yet, so it changes nothing |

## How it works

### Basic correction

When recording starts, the agent compares the sensor with the room temperature that the
operator entered. The difference is the drone's own heat, called the **offset**.

Moving air cools the board in flight, so only part of the offset is removed:

| Thrust | Part of the offset removed |
|---|---|
| Motors off | 100% |
| Under 35,000 | 62% |
| 35,000 or more | 78% |

The offset is only measured again while the motors are off.

### Cooling after takeoff

The board takes a while to cool. Changing straight to the in-flight values made the
reading 4.5 °F too warm at takeoff, and still 1.5–1.9 °F too warm after 16–20 seconds.
So the agent moves gradually from 100% to the in-flight value, with a time constant of
20 seconds. Landing starts it again.

Replaying the two flights with this change brought the average error in flight from 2.4
°F down to 0.2 °F. To switch it off, set `flight_cooling_tau_s` to 0.

### Two slower effects

`heat_bias.py` can also remove heat that builds up slowly:

- **Warm-up:** the board keeps getting warmer for minutes after it's switched on. The
  fitted values are 6.14 °C with a time constant of 130 seconds.
- **Motor heat:** heat from the motors arrives and leaves slowly. Nobody has fitted this
  yet.

Only the bench test uses this, and flights don't. On its one run, the plain correction
crept up by 1.1 °F in five minutes. With the warm-up values it stayed within 0.1 °F, but
those values were fitted on that same run.

### The bench test

This measures the correction with the motors off:

```
dronedeck thermal-test --minutes 10 --ambient 74F --reference 74.2F
```

It takes two readings a second, never starts the motors, and saves a file in
`flights/thermal-bench/` in the data folder. At the end it prints how far the
temperature drifted, and its average error against `--reference`, which is a real
thermometer's reading. Add `--no-warmup` to leave out the warm-up values.

To fit new warm-up values from that file, run this in `backend/agent`:

```
python -m dronedeck.telemetry.heat_bias fit recording.csv
```

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/telemetry/correction.py` | The correction, and the cooling after takeoff |
| `backend/agent/dronedeck/telemetry/heat_bias.py` | The two slower effects, and fitting them |
| `backend/agent/dronedeck/telemetry/bench.py` | The bench test |
| `backend/agent/dronedeck/telemetry/reader.py` | Uses the correction during a flight |

## Why it's built this way

**The basic values come from the previous team.** They were checked against a real
thermometer, so don't change them without new measurements.

**Flights don't use the warm-up values.** The model counts from the moment recording
starts. On the bench that's when the drone is switched on, but in a flight it's at
takeoff, when the board is already warm. It would remove several degrees too much.

## Things to watch out for

- **The room temperature that the operator enters matters.** The offset is worked out
  from it.
- **Before using the warm-up values in flight**, the agent has to know how long the
  drone has been switched on.
- **The basic correction has one step that ignores the slower effects**
  (`_update_estimates` in `correction.py`). Look at it again before turning them on for
  flights.

### Still to do

- Confirm the cooling after takeoff on a new mission, in another room.
- Run the bench test again to confirm the warm-up values.
- Fit the motor heat, from a recording at a known thrust.

## Testing a change

`tests/test_correction.py`, `tests/test_heat_bias.py` and `tests/test_thermal_bench.py`
in `backend/agent`.

## Related

- [Telemetry stream](telemetry-stream.md): where the temperature and the thrust come
  from.
- [Cleaning](../pipeline/clean.md): checks the corrected temperature after the flight.
- [Commands](../development/commands.txt): the bench test and the fit, with the other
  commands.
