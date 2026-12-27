# Mission lab tests

Last verified: 2026-12-24 (against the code and the flight log; nothing was
flown)

This is the plan for testing autonomous missions on the real drone. It has two
goals: to show that missions work outside the simulator, and to replace four
guessed values in the mission controller with measured ones.

## Status

**Not finished.** The controller passes its tests in simulation, and two real
missions are on record:

- **2026-10-05:** a 1 m square, flown from the app in 62 seconds (flight
  `0fca5fb4`).
- **2026-11-20:** a mission that landed normally and confirmed the fix for the
  drone locking itself after landing (mission `a9ac115d`). The flight log has no entry
  for it.

Neither is recorded as one of the five tests below, and there is no mission
report on record for either. The four values are still guesses.

## Before each session

1. Fit a charged battery and clear the area.
2. Measure where the base stations are, either in ② Position on the app's Fly page or
   with `dronedeck geometry --distance 1.0`.
3. Run `dronedeck check` and make sure it passes.
4. Create each mission in the desktop app, and **fly it from the app**. A
   mission flown from the terminal doesn't save the files the report needs.
5. Keep one hand ready on Land during every flight.

## The five tests

Do them in order, and only move on when the one before has passed.

| Test | Mission | Passes when |
|---|---|---|
| 1 | One point above the start, 0.3 m high, 5-second hold | It takes off, holds within `ARRIVE_M` of the point, lands, and ends as done |
| 2 | Two points, 0.5 m apart | It flies straight, settles and holds, and completes both points |
| 3 | A 1 m square with four points | It completes all four in order, and the report shows the drift during each hold |
| 4 | The same square, returning to the start | It lands within 10 cm of where it took off |
| 5 | Press an arrow key while it is flying between points | The mission ends as interrupted, and the drone holds its position under manual control |

**Test 5 can't pass from the app yet.** The app doesn't send movement keys during a
mission: see [Pages and windows](../desktop/pages-and-windows.md#status). Fix that first.

After every flight, run the mission report:

```
dronedeck mission-report --flight <flight id>
```

Then add an entry to the [flight log](../../flight-log.txt), newest first, with
the test number, the mission, whether it passed, and the report's figures.

## Setting the four values

When all five tests have been flown, run the report on all of the flights
together by repeating `--flight`. It suggests a figure for each value:

| Constant | How to choose it |
|---|---|
| `ARRIVE_M` | Larger than the worst drift measured while holding (the report uses the 95th percentile). If it is smaller, a drone that is holding still may never count as arrived. |
| `SETTLE_S` | Based on how long the drone usually took to settle |
| `SETTLE_TIMEOUT_S` | Well above the slowest time it took to settle |
| `TRANSIT_MARGIN_S` | Above the largest delay between the planned and actual flight time |

The report only suggests; a person decides. Change the values in
`backend/agent/dronedeck/mission/controller/mission_controller.py`, and write
the measurement and the flights it came from beside each one. Have someone else
review the change.

Use the same recordings to update the simulator. `lag_s` in
`backend/agent/tests/sim_drone.py` is how slowly the simulated drone follows a
command. It is currently a guess of 0.5 seconds.

## Things to watch out for

- **Check the flight time against the estimate.** The app uses the estimate to
  decide whether the battery is sufficient. In simulation, a three-point mission
  took 1.7 seconds longer than estimated. If real flights also take longer, the
  estimate needs correcting.
- **These are not the same as the flight log's "ladder".** The numbered steps in
  the flight log test basic hovering and manual flight, and should pass first.

## Related

- [How autonomous flight works](how-autonomous-flight-works.md): the whole system in one
  page.
- [Mission controller rules](mission-controller-rules.md): what the controller
  should do in each of these tests.
- [Mission controller](mission-controller.md): how missions are started, and
  the mission report.
- [Flight status](../backend/flight-status.md): what has been proven on the real
  drone so far.
- [Flight log](../../flight-log.txt): where every result is recorded.
