# Telemetry stream

Last verified: 2026-12-24 (against the code)

The telemetry stream is the agent's one source of live readings from the drone. It asks
the drone for 42 values, 10 times a second, and every part of the system reads the same
ones: the safety guard, the recordings, the live upload and the app. What the operator
sees is exactly what the flight recorded.

## How it works

| Group | What it holds |
|---|---|
| `flight` | Position, speed, tilt, thrust, and the state of the motors |
| `power` | Battery voltage and state, whether the drone agrees to fly, and the four motors |
| `environment` | Temperature and air pressure from the barometer |
| `motion` | Acceleration and turning rates |
| `control` | What the drone's own height controller is aiming for, and the barometer's height |
| `positioning` | Which base stations are received and usable, the light on the deck's four sensors, and the drone's estimate of its error |

The exact names are in `WINDOWS` in `stream.py`.

The drone sends values in blocks of at most 26 bytes. `pack_blocks` fits the values into
as few blocks as it can, using the size that the drone reports for each one. On
2026-09-16 the lab drone sent 34 values in 5 blocks with none missing. Eight more have
been added since, and the count hasn't been recorded again.

Code can use the stream in two ways: get each new reading as it arrives (`subscribe`),
or ask for the latest one (`snapshot`).

### What is saved

Readings are shown whenever the drone is connected, but saved only during a session:

| Recording | How often | When |
|---|---|---|
| Flight file (CSV) | 10 per second | During a flight |
| `samples.csv` in the [session history](session-history.md) | 1 per second | The whole session |
| [Flight trace](flight-tuning.md#the-flight-trace) | 10 per second | Manual flights and missions |

The flight file is written to the laptop first. The live upload sends the same rows in
groups of 50, and can never slow down the flight. During a mission, each row also
carries `point_id`, the inspection point where the drone was holding.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/telemetry/stream.py` | Asks for the readings, and passes them on |
| `backend/agent/dronedeck/telemetry/reader.py` | Turns readings into rows during a flight |
| `backend/agent/dronedeck/telemetry/row.py` | The columns of a row |
| `backend/agent/dronedeck/telemetry/sinks.py` | Writes rows to the file and to Supabase |

## Why it's built this way

**One request serves everyone.** The agent used to ask the drone for its position
separately, four times a second, which added radio traffic while the drone was hovering.
Showing another existing value in the app costs no radio traffic at all.

**Ten readings a second is enough.** The guard can notice a fault within a tenth of a
second, and it leaves room on the radio for the 50 commands a second that Manual mode
sends.

**A missing value isn't an error.** If the drone's firmware doesn't have one, the app
says "not available on this drone" instead of showing zero.

## Things to watch out for

- **Don't put more than 26 bytes in a block.** The firmware rejects the block without
  saying so. Use the size that the drone reports, not one you expect.
- **Search the drone's list of values by group.** `"baro.temp" in toc.toc` is always
  false, which once looked like a drone with no barometer. Use `has_log_variable`.
- **Blocks arrive separately**, so the first reading can be missing some values.
- **Only one program can use the radio.** A second one gets "No such device", and can
  block the first.
- **The height in a flight row is already measured from the floor.** Don't subtract the
  floor again. The web dashboard once did, and showed the wrong heights.
- **If `point_id` can't be read, the row is saved without it.** A row is never dropped
  for that.

## Testing a change

`tests/test_stream.py`, `tests/test_recorder.py`, `tests/test_reader_toc.py` and
`tests/test_sinks.py` in `backend/agent` cover the blocks, the rows and the files.

## Related

- [Flight safety](flight-safety.md): the guard that watches these readings.
- [Sessions and modes](sessions-and-modes.md): when readings are only shown, and when
  they are saved.
- [Temperature correction](temperature-correction.md): turns the barometer's temperature
  into the room's.
- [Agent API](agent-api.md): sends the readings to the app.
- [Offline sync](offline-sync.md): uploads the rows.
- [Data pipeline](../pipeline/data-pipeline.md): uses the flight file, grouped by
  `point_id`.
- [Pages and windows](../desktop/pages-and-windows.md): the live readings on screen.
