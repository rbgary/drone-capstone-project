<!--
This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the syncer's on_result_sent hook (the fault verdict).

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the sign-in renewal before every call, after five days of 401s,
and that a failed call now says why.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It links the gauge photo upload, which follows the same saved-first rule.
-->

# Offline sync

Last verified: 2026-12-24 (against the code)

The drone can fly without internet. Everything is saved on the laptop first, and
uploaded to Supabase when there's a connection. The laptop has to do the sending,
because no server can reach into it.

## Status

Working. What happens when Supabase's file storage is full has been tested with
stand-ins only, because it has never happened for real.

## How it works

### The outbox

Records that are waiting to be uploaded sit in the **outbox**, a folder in the agent's
data folder with one small file per record. Once Supabase has a record, an audit entry is
removed. Every other record stays in the folder, marked as sent, because later uploads
look things up in it.

The agent uploads when someone signs in, when a flight or session ends, and every
minute. The app shows what is still waiting, and says that everything is uploaded only
when it is.

### The order

Records refer to each other, so each upload pass sends them in this order:

1. Audit entries, which depend on nothing
2. Drones
3. Sessions
4. Flights. For each one: its record, its readings, then its file
5. Session readings (`samples.csv`), 500 at a time, continuing where the last pass
   stopped
6. Processed results and findings for flights
7. Processed results for sessions
8. Playback: the plan as it was flown, and the trace

Results and playback wait until their flight's readings are up. Processing a flight
again replaces its old result. Playback for flights that were recorded before the
feature existed is added when the agent starts.

If Supabase refuses a playback because the flight belongs to another account, the agent
stops trying to send it.

Gauge photos follow the same rule of saving first, but have
[their own queue](../pipeline/gauge.md).

### A flight's readings

Each reading is written to a file on the laptop as it arrives. While there is internet,
the same readings are also sent live. After the flight, the agent asks Supabase for the
last reading it has, and sends the rest.

The whole file is also compressed and uploaded to the `flight-logs` storage. The server
is then asked to fill in anything missing from the file, which would let the upload
finish even if the laptop is closed. Nobody has confirmed that the server can do this:
see [Storage and backfill](../supabase/storage-and-backfill.md). A flight on a full
battery makes a file of about 470 KB, or 250 KB compressed.

### When file storage is full

Files and database rows have separate limits in Supabase. If storage refuses a file, the
agent skips the other files until the next pass, and still sends every row. The flight
stays in the outbox until its file is up.

Before a session starts, the Fly page shows that files aren't uploading. The app says
that storage is full when the error mentions a quota or has the code 402. That is a
guess, because Supabase doesn't document the message.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/sync/outbox.py` | The records that are waiting |
| `backend/agent/dronedeck/sync/syncer.py` | When things are sent, and in what order |
| `backend/agent/dronedeck/sync/cloud.py` | Every request to Supabase |
| `backend/agent/dronedeck/sync/samples.py` | Session readings |
| `backend/agent/dronedeck/sync/results.py` | Processed results |
| `backend/agent/dronedeck/sync/flight_playback.py` | Plans and traces |
| `backend/agent/dronedeck/telemetry/sinks.py` | Writes readings to the file, and sends them live |
| `backend/agent/dronedeck/paths.py` | Where the data folder is |

## Why it's built this way

**The file on the laptop comes first.** Writing it doesn't depend on a network, and a
flight can't be repeated.

**The laptop chooses the ids.** A flight without internet already has the id that its
readings use, so nothing has to be changed later.

**Sending something twice is harmless.** Records are matched by id, and readings by
flight and number. That makes it safe to try again after any failure.

**The agent signs in as the operator.** It never contains the service-role key, which
skips every access rule. The agent is part of an installer, so anyone could take the key
out of it.

**Full storage doesn't hold up the rows.** Originally, one refused file ended the whole
pass, and the dashboard stopped updating without saying why.

## Things to watch out for

- **Renew the sign-in before every request.** It expires about once an hour, and the
  Supabase library stops renewing it after one failure. Nothing was uploaded for five
  days because of this. `_signed_in_client` in `cloud.py` handles it.
- **Say why a request failed.** Those five days of logs only said "APIError". Log the
  type and code, but never the raw message.
- **An unfinished flight is closed when the agent starts.** If the app closed during a
  flight, its record had no end and waited forever. It's now marked as interrupted,
  using the time of its last reading.
- **A flight with no readings is complete** once its record is up. Such flights used to
  be retried on every pass.
- **Write only in the data folder.** Inside an installed app, a relative path can point
  somewhere that can't be written.
- **Write to a temporary file, then rename it**, so a crash can't leave half a record.
- **Sort the outbox by time, not by file name.** The names are random.
- **Read column types with `get_type_hints()`.** Reading `__annotations__` directly
  gives text, which once made every resumed upload wrong.
- **An older database may not have `telemetry.point_id`.** The agent sends those
  readings again without it, because one refused batch would hold up everything behind
  it.
- **Old camera frames may still be in `outbox/frames/`.** Nothing reads or deletes them.
- **Never commit flight data to git.**

## Testing a change

In `backend/agent`: `tests/test_sync.py`, `tests/test_storage_full.py`,
`tests/test_cloud_auth.py`, `tests/test_session_samples.py`,
`tests/test_results_upload.py` and `tests/test_playback_cloud.py`.

## Related

- [Telemetry stream](telemetry-stream.md): where the readings come from.
- [Audit trail](audit-trail.md): sent first in every pass.
- [Session history](session-history.md): the operator's own copy, which stays on the
  laptop.
- [Storage and backfill](../supabase/storage-and-backfill.md): what the server does
  with the files.
- [Results](../pipeline/results.md): what is uploaded for a processed flight.
- [Session processing](../pipeline/session.md): what is uploaded for a session.
- [Fault verdict](../pipeline/health.md): starts after a flight's result is uploaded.
- [Gauge photos](../pipeline/gauge.md): uses the same rule, with its own queue.
- [Playback](../desktop/mission-playback.md): shows flights from any computer.
- [Data model](../supabase/data-model.md): the tables that everything is uploaded to.
