This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the syncer's on_result_sent hook (the fault verdict).

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the sign-in renewal before every call, after five days of 401s,
and that a failed call now says why.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It links the gauge photo upload, which follows the same saved-first rule.

OFFLINE SYNC — flying with no internet, and getting the data up anyway
======================================================================

WHAT IT IS

A flight is written to this laptop first and uploaded afterwards. A laptop with
no internet flies exactly as well as one with internet: records sit in a local
outbox until a sync succeeds and are deleted only once the server has them.

The laptop has to be the one that pushes — no server can reach into it. That is
the same constraint as the radio.


WHERE IT LIVES

  backend/agent/dronedeck/sync/outbox.py   records waiting, one file each
  backend/agent/dronedeck/sync/cloud.py    every call made to Supabase
  backend/agent/dronedeck/sync/syncer.py   when and in what order
  backend/agent/dronedeck/sync/samples.py  a session's samples.csv as rows
  backend/agent/dronedeck/sync/results.py  a flight's result.json as rows
  backend/agent/dronedeck/sync/flight_playback.py  a flight's plan as flown and
                                             control trace, for playback
  backend/agent/tests/test_results_upload.py
  backend/agent/dronedeck/paths.py         where the data dir is
  backend/agent/dronedeck/telemetry/sinks.py  CSV first, then cloud
  backend/agent/tests/test_outbox.py, test_syncer.py
  backend/agent/tests/test_storage_full.py  a full bucket holds back no rows
  desktop/src/pages/home/HomePage.tsx      the storage message on Home


THE ORDER (records reference each other)

  audit events -> drones -> sessions -> flights -> telemetry rows -> CSV file
  -> session vitals (sync/samples.py, Kind.SAMPLES)
  -> pipeline results (sync/results.py, Kind.RESULTS)
  -> playback: plan as flown and control trace (LAST: sync/flight_playback.py,
     Kind.PLAYBACK — migration 20261011000019)

Session vitals go last because their table (migration 20261006000013) may not
exist yet: until it does that step fails with "apply migration
20261006000013", and everything before it has already gone. One outbox record
per session, a cursor through samples.csv moved after each 500-row batch, sent
once the session has ended and every row is up.

Pipeline results go after them for the same reason (migration
20261009000016). `dronedeck process --flight` queues one record per flight
once result.json is written (the agent wakes the syncer when a processing job
finishes); the syncer waits while the flight's own record is still pending,
then upserts pipeline_results on flight_id, upserts pipeline_findings on
their ids, and deletes the flight's findings the new result no longer makes.
Processing a flight again re-queues it, which replaces what was uploaded.
(Until 2026-11-15 it first uploaded the enhanced frames from a cursor; a
result carries no frames since pipeline "4".) Proved against the local stack
with the real client, 2026-10-09.

Playback goes last of all (migration 20261011000019), for the same reason:
one record per flight (Kind.PLAYBACK), queued when the flight ends and — for
flights flown before it existed — when the agent starts (queue_past_flights).
It holds only the flight id, a plan_sent flag and a cursor: the files are
found when it is sent (playback.files_of — one rule for where a flight's files
are). It waits for the flight's own row, sends the plan once, then the trace
from the cursor in 500-row batches, and is given up — not retried every pass —
when Supabase refuses it by policy (a flight another account flew) or the
files are gone. Proved against the local stack with the real client and a real
lab flight (fdd57690), 2026-10-11.

Audit events deliberately have NO foreign keys, so they can go first and never
wait for a flight row that may not exist yet.

The sync runs during a flight, when a flight ends, at sign-in, and every minute
while anything is unsent. The window shows what is pending and will not report
"all data synced" until the outbox is empty.


FILE STORAGE NEVER HOLDS BACK THE ROWS (2026-11-11)

File storage (the flight-logs bucket; flight-frames too until the camera went,
2026-11-15) and the database are
separate resources with separate quotas: the free plan has 1 GB of files and
500 MB of database. Before this, the pass ran in order and one error ended it,
so a full bucket stopped vitals, results, findings and playback reaching
Supabase too, and the dashboard quietly stopped updating (found 2026-11-08).

Now every file upload goes through Syncer._store. The first one that storage
refuses (a StorageError from cloud.py) skips every other file upload for the
rest of that pass, and the database rows go on without them:

  the flight's CSV     the telemetry rows go; the flight is marked `_rows_sent`
                       and stays pending (counted in "flights to upload", shown
                       as "uploading") until the log file is up
  results, playback    wait for the flight's rows (`_rows_sent` or `_sent`),
                       not for its log file

The next pass tries storage once more, so uploads resume by themselves once
space is freed, with nothing sent twice. (The feat/no-camera merge, 2026-11-18,
dropped this section's two frame cases — the session frames' cursor and a
result's enhanced frames — with the uploads themselves; the flight's CSV is
the one file the syncer sends now.)

The window says so: the sync status carries `storage_error` (a sentence) and
`storage_full`, and Home shows it under the last upload attempt. `last_error`
stays empty when every row went. "Full" is a guess at the wording, because
Supabase does not document the refusal and it has not happened here: a 402, or
"quota" in the error (cloud.storage_quota_refused; a 413 is one file over the
size limit, not full). Anything else reads "Photos and flight logs did not
upload". The raw refusal is logged once, when storage starts refusing, so the
first real one shows what it looks like. A database error still ends the pass
as before.

Verified 2026-11-11 by tests/test_storage_full.py (14 tests; 5 of them fail
against the old behaviour), not against a real full bucket.


CSV AND SERVER-SIDE BACKFILL

Every row is appended to a CSV on this laptop as it arrives, flushed per row.
The same rows upload as database rows while online. If a flight ends with rows
still unsent, the gzipped CSV is uploaded to the private `flight-logs` bucket
and the server backfills the remainder from that one file, rather than the
laptop replaying thousands of inserts.

Measured, so nobody has to guess: 202 bytes per row, about 470 KB for a
full-battery flight, roughly 250 KB gzipped. One upload, not a cron job.


DECISIONS

- Ids are generated on the laptop, not by the database. A flight that happened
  offline already has the id its telemetry rows reference, so uploading later
  needs no translation and re-uploading changes nothing.
- Everything is idempotent: records upsert on their own id, telemetry upserts on
  (flight_id, index) with ignore-duplicates, and a CSV already in storage counts
  as success rather than an error.
- Resume asks the server for max_telemetry_index(flight_id) and continues from
  there, instead of re-sending from row zero.
- The agent signs in as a real operator account with the publishable key and
  acts as `authenticated` under RLS. It NEVER carries the service-role key: this
  code ships inside an installer, and that key would bypass every policy for
  everyone who downloads it.


INVARIANTS

- THE SIGN-IN IS RENEWED BEFORE EVERY SUPABASE CALL (cloud.py
  _signed_in_client, 2026-11-29). The sign-in expires about hourly, and the
  library's own renewal is a timer that gives up for good after one error it
  does not class as retryable (a network blip, a laptop waking before Wi-Fi).
  Nothing renewed it after that: from 2026-11-24 17:28 to 2026-11-29 15:57
  every session save failed with 401 — 202 times — and nothing reached
  Supabase until the app restarted. get_session() renews only near expiry, so
  it costs nothing otherwise; a renewal that fails is a CloudError and the
  next pass tries again.
- A FAILED CALL SAYS WHY (cloud.py _why): a CloudError's own words, else the
  error's type and code ("APIError 42501") — never only "APIError", which is
  all those five days of log lines said. Never the provider's raw message.
- NO CAMERA FRAMES SINCE 2026-11-15. Kind.FRAMES (one record per session, a
  cursor through frames.csv) went with the camera. A laptop's unsent frames
  records stay in <outbox>/frames/ on disk, untouched and never read; nothing
  deletes them, and the frames already uploaded stay in the flight-frames
  bucket.

- Write the CSV first, then upload. A local write cannot fail; a flight cannot
  be re-run (CLAUDE.md #6).
- A FLIGHT THAT WROTE NO ROWS IS SENT once its record is up (rows_written 0
  counts as complete). It used to wait for a first row that would never come,
  so five empty flights were retried every pass for weeks — "0 of 0 rows
  uploaded" in the log every two minutes (found 2026-10-09; test_sync.py).
- A FLIGHT THE APP CLOSED MID-WAY IS CLOSED WHEN THE AGENT STARTS
  (close_orphaned_flights, before the syncer): its record had no ended_at, so
  it was "still flying" for ever — telemetry polled every pass, the CSV never
  uploaded, its pipeline result held behind it (eight flights from the
  2026-09-22 bring-up, found 2026-10-09). Ended at the CSV's last row, aborted,
  outcome "interrupted", with the rows the CSV holds. Off in tests with
  DRONEDECK_RESUME=0, like resuming processing.
- Write to the APPLICATION DATA DIRECTORY, never a relative path. Inside a
  bundled .app the working directory is "/", where the write fails — paths.py
  exists for exactly this.
- Files are written atomically (temp file + rename), so a crash mid-write cannot
  leave a half-record.
- Sort the outbox by occurred_at, never by filename. Filenames are random UUIDs,
  so ordering by name replayed history in arbitrary order.
- Resolve type hints with get_type_hints(), not __annotations__. Under PEP 563
  the annotations are strings, so `index + 1` concatenated instead of adding and
  every resumed upload was wrong.
- Flight data never goes in git.

- telemetry.point_id (migration 20260928000012) may not exist on the database
  yet. A batch with no point id sends no point_id key; a batch refused over the
  column is re-sent without it (sync/cloud.py). One failed batch aborts a whole
  sync pass, so refusing would stall every flight and frame behind it.

RELATED

shares-data-with  ../pipeline/gauge.md
                  gauge photos follow the same rule — saved on this laptop
                  first, sent on the gauge worker's pass, retried; not the outbox
consumed-by       ../pipeline/results.md
                  Kind.RESULTS: a processed flight's result and findings,
                  uploaded near the end of a pass
consumed-by       ../desktop/mission-playback.md
                  Kind.PLAYBACK: a flight's plan as flown and control trace,
                  last in a pass; queued at flight end and, for flights flown
                  before it existed, when the agent starts
consumed-by       ../pipeline/session.md
                  Kind.SESSION_RESULTS: a session's own result, after the
                  session's row, last in a pass
shares-data-with  ../supabase/storage-and-backfill.txt
                  the flight's gzipped CSV in flight-logs and the frames in
                  flight-frames — one storage quota; when it refuses, the
                  files wait here and the rows go on
consumed-by       ../pipeline/health.md
                  Syncer.on_result_sent: once a flight's result is up, the fault model may run
