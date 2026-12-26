# Session history

Last verified: 2026-12-24 (against the code)

The agent keeps a record of every session on the laptop, so that the desktop app can
show it with or without internet. A record says who flew which drone and when, lists the
flights, and holds one reading per second for the whole session, including the time on
the ground.

## How it works

Each session has a folder in the agent's data folder:

| File | What it holds |
|---|---|
| `sessions/<session id>/meta.json` | The operator, the drone, the start and end, why it ended, the flights, and a summary of the battery, height and temperature |
| `sessions/<session id>/samples.csv` | Every live reading, once a second. About 1 MB an hour |
| `sessions/<session id>/missions/<flight id>.json` | For a mission, the room and the plan exactly as it was flown |

Each flight in `meta.json` also says how far its processing has got: waiting, running,
done or failed. See [Data pipeline](../pipeline/data-pipeline.md).

If the drone had no position, `meta.json` keeps the reason, so a flight on the barometer
can still be explained later.

The app shows the history as recent sessions on the Control page, on the Sessions page,
and in a log under each group of readings. It reads it through `/history/sessions` and
`/history/flights`, and asks for up to 5,000 readings at a time.

A copy of `samples.csv` is uploaded for the web dashboard. The file stays on the laptop.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/history.py` | Writes and reads the records |
| `backend/agent/dronedeck/session.py` | Opens a record when a session starts, and closes it when it ends |
| `backend/agent/dronedeck/sync/samples.py` | Uploads the copy of `samples.csv` |
| `desktop/src/pages/sessions/` | The Sessions page, the recent sessions and the logs |

## Why it's built this way

**The history is separate from the upload queue.** The queue only tracks what still has
to reach Supabase. The operator's own history shouldn't depend on whether an upload
worked.

**It is also separate from the flight recordings.** Those hold 10 readings a second, but
only while flying. A failed check or a takeoff that was called off would be missing.

**Every reading carries its mode.** Older sessions could switch between Auto and Manual,
so each reading says which mode was in use. The app's filter then shows only the
matching readings. Live readings are never filtered.

## Things to watch out for

- **Write `meta.json` through the code in `history.py`.** It writes a temporary file and
  renames it, so a crash can't leave half a record. While a session is open its record
  is held in memory, so a change made directly to the file is lost at the next save.
- **Only one thing may write a closed session at a time.** Two processing updates once
  wrote together and left a broken file. `tests/test_processing.py` checks this with
  eight threads.
- **Heights are measured from the floor**, and stay empty until the floor is known.
  Without base stations, the drone's own height value is noise, so it's never shown.
- **Session ids come from web addresses.** Any id with `/`, `\` or `.` in it is refused
  before it reaches the disk.
- **Reading the history needs the control token**, because it contains names and flight
  data.
- **Older records may lack newer fields, or have a purpose of "capture"** from when the
  drone had a camera. They still have to load.

## Related

- [Sessions and modes](sessions-and-modes.md): when a session starts and ends.
- [Offline sync](offline-sync.md): uploads the copy of the readings.
- [Agent API](agent-api.md): the `/history` addresses.
- [Data pipeline](../pipeline/data-pipeline.md): finds a flight's plan here, and saves
  its progress here.
- [Session processing](../pipeline/session.md): uses `samples.csv` as its input.
- [Playback](../desktop/mission-playback.md): reads the plan as it was flown.
- [Operator dashboard](../frontend/operator-dashboard.md): the Sessions page on the
  web, which reads the uploaded copy.
