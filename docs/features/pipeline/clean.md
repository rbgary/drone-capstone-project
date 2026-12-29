<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.
-->

# Cleaning the sensor readings

Last verified: 2026-12-24

The first stage of the [data pipeline](data-pipeline.md). It finds readings that
came from a misbehaving sensor and marks them, so that a faulty sensor isn't
mistaken for faulty equipment. The later stages skip whatever it marks.

The cleaner only adds marks, called flags. It never changes or deletes a
reading.

## Status

Finished and in use. Two small checks remain:

- **Speed on the lab laptop.** Cleaning one flight took 19.5 milliseconds on the
  development Mac. It hasn't been timed on the lab laptop.
- **Pressure values that may be stuck.** In testing, five flags marked pressure
  that stayed exactly the same for 10 or more readings. Nobody has checked
  whether the sensor really froze.

## How it works

The cleaner is `RobustCleaner` in
`backend/agent/dronedeck/pipeline/stages/clean/robust.py`. In saved results it
appears as `robust@1`, its name and version.

It checks temperature, pressure, position and battery voltage. Each flag has a
type and a sentence explaining it:

| Flag | What it means | Limit |
|---|---|---|
| `missing` | No value was recorded | |
| `out_of_range` | The value can't be real | Temperature outside -40 to 85 °C, pressure outside 300 to 1250 hPa, battery outside 2.5 to 4.4 V, or a position more than 20 m out on any axis |
| `untrusted` | The position is a guess, because the drone received no base station | |
| `stuck` | The sensor keeps repeating exactly the same value | 10 readings in a row |
| `implausible` | The value changed faster than is possible | Position moving faster than 2 m/s, or battery voltage jumping by more than 1 V |
| `spike` | One value is far from those around it | More than 3 times the normal noise, and at least 0.15 °C or 0.09 hPa |
| `gap` | Readings were lost before this one | A skipped row, or more than 0.25 seconds between readings |

If several apply to one value, it keeps the one nearest the top of the table. A
gap marks the whole reading instead of a single value.

On the website, the Raw chart shows every recorded value, with the flagged ones
marked as points. The Clean chart leaves the flagged values out.

### Corrected temperature is checked differently

The drone's own electronics warm its temperature sensor. The agent therefore
records two temperatures: the raw one, and a corrected one with the estimated
warming, called the offset, subtracted.

That offset is meant to jump whenever the drone changes thermal state: idle,
flying normally, or flying at high power. This happens about 4 times in a
typical flight, and once happened 79 times. A simple spike check mistakes those jumps for
sensor faults, so the cleaner does this instead:

- If the raw temperature is stuck or has a spike, the corrected one gets the
  same flag, because it was calculated from it.
- Otherwise, it compares the offset with nearby readings in the same thermal
  state. A jump when the state changes is expected; a jump within one state is
  not.

If a flight has no raw temperature, the corrected one is checked like any other
sensor.

## Why it's built this way

- **It replaced an earlier cleaner, `hampel@1`.** Both were tested on the same 66
  real flights, five times each, with known faults added in different places:

  | | Earlier cleaner | Current cleaner |
  |---|---|---|
  | Added faults caught | 97.4% | 100% |
  | Good values flagged by mistake | 0.140% | 0.011% |
  | Flags on a simulated heat source, which should have none | 632 | 0 |
  | Time per flight | 38.7 ms | 19.5 ms |

  Nearly all of the earlier cleaner's mistakes were the offset jumps described
  above.
- **A stuck sensor is still stuck after a gap.** The count continues across
  missing readings. The earlier cleaner started again after each gap, which is
  why it missed 23 faults in one of the test runs.
- **There is no rule against temperature or pressure changing quickly.** A real
  heat source causes a steady rise, which is exactly what the pipeline is meant
  to find.
- **Short pressure pulses during bursts of full thrust are flagged on purpose.**
  The propellers cause them, not the room. They account for 114 of the 119
  "mistakes" counted in testing.
- **Battery voltage is never checked for being stuck.** It is recorded more
  slowly than the other values, so it normally repeats, up to 28 times in a row.
- **After a sudden position jump, the new position is eventually accepted.** If
  the estimate stays in the new place for more than half a second, it becomes
  the reference. Otherwise every later reading would be flagged.

## Things to watch out for

- **Every limit comes from a measurement.** They are recorded in
  `ml/sensor-faults/MEASUREMENTS.txt`. If you change a limit, measure it again
  and update that file.
- **Limits given in seconds depend on how often readings arrive.** A flight
  records ten readings a second, but a
  [session](session.md) records one. Use `period_s` from the flight's context,
  never a fixed 0.1 seconds. When this was fixed at 0.1, every session reading
  was marked as a gap. Limits counted in readings, such as the 10 for a stuck
  value, are the same for both.
- **The 2 m/s position limit is shared with the flight safety guard.** It is
  imported from `backend/agent/dronedeck/safety/flight_guard.py`, so changing it
  there changes the cleaner too.
- **Spike checks never look across a gap,** because values on either side of lost
  time can't be compared fairly.
- **Don't store anything between flights.** Two flights may be cleaned at the
  same time.

## Testing a change

`backend/agent/tests/pipeline/test_clean.py` checks each rule. It also confirms
that a real flight gets no false sensor flags, and that a flight gets the same
flags in Fahrenheit as in Celsius.

To compare cleaners on a folder of recorded flights, use
`ml/sensor-faults/evaluate.py`; the command is at the top of
`MEASUREMENTS.txt`. It adds known faults with `plant_faults.py`.

Its `--cleaner hampel` option, which runs the earlier cleaner, doesn't work at the
moment. `hampel_v1.py` loads that cleaner from an old Git commit, but looks for it
under the agent's current package name instead of the name it had then.

## Related

- [Data pipeline](data-pipeline.md): runs this stage and passes its flags on.
- [Stage rules](stage-rules.md): the rules that this and every other stage must
  follow.
- [Classify](classify.md): the next stage, which uses only the values that
  weren't flagged.
- [Session](session.md): runs the same cleaner on the readings taken around the
  flights.
- [Temperature correction](../backend/temperature-correction.md): calculates
  the corrected temperature and the thermal states used here.
