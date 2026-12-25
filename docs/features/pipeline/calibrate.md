<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records that no heat-source flights will be flown.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9; nothing in it changed.
-->

# Calibrating against a real heat source

Last verified: 2026-12-24

The `dronedeck calibrate` command measures what a known heat source, such as a
hand warmer, does to the drone's temperature sensor. It then recommends limits for
the [data pipeline](data-pipeline.md).

## Status

**The command is finished, but it has never been used on a real flight.** It was
tested on a recorded flight with artificial heat added.

No heat-source flights will be flown (decided 2026-12-05). This means the
pipeline's temperature limits stay provisional: they are based on normal flights
only. The command is kept in case a later team wants to do the flights.

## How it works

### Running a calibration

1. Place a hand warmer, or any steady heat source, at one inspection point of a
   mission, at the height the drone will hold there. Write down the point's name.
2. Fly the mission. Two or three flights are better than one, with the heat source
   at different points if possible.
3. On the same laptop, run the command with one `--at` for each `--flight`, in the
   same order:

   ```bash
   dronedeck calibrate --flight <flight id> --at P2 --flight <flight id> --at P3
   ```

4. Read the table it prints. For each marked point, it shows:
   - the largest difference from the expected cooling curve
   - whether the current limits would find it, and at what severity
5. If it recommends a change, make the change in a pull request that others can
   review. Refer to the saved report in `ml/anomaly-eval/MEASUREMENTS.txt`.

The report is saved in the `calibration` folder of DroneDeck's data folder. The
command only reads recordings. It never connects to the drone.

### What it recommends

- **The smallest difference that counts as an event** should stay above the largest
  variation seen where there was no heat source.
- **The warning level** should be low enough that the weakest heat source tested
  is at least a warning. It is never set below 1.1 times the smallest difference.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/pipeline/calibrate.py` | Measures the flights and makes the recommendations |
| `backend/agent/dronedeck/cli.py` | The command itself (`cmd_calibrate`) |
| `backend/agent/tests/pipeline/test_calibrate.py` | Tests |

## Why it's built this way

- **It never changes the code.** A new limit affects every later flight, so a
  person should review it, with the report as evidence.
- **It says when a heat source is too weak.** It suggests moving the source closer
  or using a warmer one. Lowering the limit instead would make normal flights look
  unusual.

## Things to watch out for

- **It only measures temperature.** The pressure limits can't be checked this way.
- **It refuses a point that wasn't in the flight's plan**, so check the point's
  name if you get an error.
- **The critical level is shown but never adjusted.** Only the smallest difference
  and the warning level can change.

## Related

- [Classify](classify.md): uses the smallest difference that counts as an event.
- [Interpret](interpret.md): uses the warning and critical levels.
- [Data pipeline](data-pipeline.md): the stages this command runs again.
- [Fault verdict](health.md): depends on the same limits, so it is provisional too.
