This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records ONE GAUGE ALONE IN THE PHOTO (section 5): the
status dial is never read as pressure, and a big dial alone stops the other search early.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records that every gauge text an operator sees is plain words, from the agent
to the photo rows (v3 page 8), and the photos-read notice's colour and timing (page 9).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It records redesign v3: View results, and the notice when photos finish reading.

This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the indicator-light reader (section 1b).

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the required-photos dialog after every mission or Manual landing,
what is owed and declining it, and that the migrations are applied; photos of any part of
the machine, steps worded for any computer, and no OS notification.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Control page's photo upload (4b): saved on the laptop,
sent through the agent, read, and shown with each photo's labels.

================================================================================
THE GAUGE PIPELINE — a batch of uploaded photos in; a pressure reading AND a
system status reading per photo out, on ONE picture, stored and shown on the web
Last verified: 2026-12-02 on redesign-desktop-app, for ONE GAUGE ALONE IN THE PHOTO
(section 5): the 4 photos of the 2026-12-02 mission (IMG_1725, 1735, 1743, 1748) read
by hand before and after; tests/pipeline/test_gauge.py 51 green, its 4 new tests
failing on the old code. Before that, 2026-12-02 on redesign/desktop-v3 — View results, the watched batch and the notice re-read against GaugePhotosRequired.tsx; pnpm build; the harness's reading window and notice measured at 720, PASS; NOT run against a real upload. Before that, 2026-12-01 on light-reader-integration — the lights split out to lights.txt and
the dial.py and status.py bands re-read for health.txt; ruff, mypy and pytest green. Before that, 2026-11-29 on photo-upload-integration, for the REQUIRED-PHOTOS
dialog (section 4b): agent ruff, mypy and pytest green (1542, of which
tests/test_gauge_owed.py 16 — owed per landing, a Hover test owes none,
declining needs a reason and is audited, a broken listener never stops a
landing being recorded, the sign-in renewed before every call); desktop pnpm
build; the dialog's three states and the panel measured in the harness at
720/900/1024/1280/1600 px, both themes, 40 PASS, self-test FAILS as it must.
Migrations 22 and 23 ARE applied on tmswmgwomoabvftdreeb (the owner,
2026-11-29, supabase db push --remote). NOT YET: a flight in the rebuilt app
with real photos — the first build (11/24's panel) was flown 2026-11-29 and
the panel was never seen, which is why the dialog exists. 2026-11-24 on
photo-upload-integration, for the Control page's upload (section 4b): agent ruff, mypy and pytest green (1526, of which
tests/test_gauge_uploads.py 22 — saved first, sent in order, resumed after a
lost connection, released last, the API end to end with a fake Supabase);
desktop pnpm build; the panel measured in the harness at 720/900/1024/1280/
1600 px in both themes, 30 PASS, and the self-test FAILS as it must. NOT run:
against the hosted database — migrations 22 and 23 were NOT applied there
(checked 2026-11-24: "Could not find the table 'public.gauge_batches'") —
since applied, 2026-11-29.
2026-11-23 — agent ruff clean, mypy no new errors, pytest
(tests/pipeline/test_gauge.py, tests/test_gauge_worker.py) green; the refactor
checked against the original scripts (pressure and system status, greyscale and
colour readers) on synthetic photos: identical results.
NOT YET RUN: the migration against a Supabase stack, the worker against a real
database, the frozen sidecar, and the reader on REAL gauge photos (the repo has
none; the tests draw a dial). Do those before calling it shipped.
SOURCE: backend/agent/dronedeck/pipeline/gauge/photo.py (reading),
        backend/agent/dronedeck/gauge_uploads.py (the Control page's upload)
================================================================================

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
A user uploads a batch of photos of the gauges on the web. Each photo shows TWO
gauges, the pressure gauge with the system status gauge below it. Each is
stored in Supabase, read by the pipeline, and comes back as TWO readings — the
pressure in kPa (0-600) and the system status (0-100), each with a band: ok,
warning or danger — and ONE annotated picture holding both dials, with both
results in its top right corner (the pressure line above the system status
line, each in its band's colour). The readings are stored on the photo's row,
so the page reads them from the database.

This is a SECOND pipeline beside the flight's (data-pipeline.md): its unit of
work is an uploaded photo, not a recorded flight, and it has no stages to plug
in. It came from five scripts the pipeline owner wrote
(imageReticleTest, pressureReader, pressureReaderColor, systemStatusReader,
systemStatusReaderColor); they are now the modules below, and the scripts are
gone. The two gauges used to be read by separate scripts that each drew their
own picture; one photo now makes one picture.

-----------------------------------------------------------------------------------------------------------------------------------------------------------
1b. THE TWO LIGHTS  (moved to lights.txt, 2026-12-01)
--------------------------------------------------------------------------------
Every photo is also searched for the two indicator domes: ON, off, unknown, or
not visible. How, what is guarded, and what is still wrong: lights.txt. They are
stored in gauge_images.detail.lights (jsonb), with no migration.

--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/pipeline/gauge/
    reticle.py   the drone camera's crosshair, inpainted away   (imageReticleTest)
    dial.py      the dial's geometry, the 0-600 kPa scale, the greyscale
                 reader, Reading and its bands                   (pressureReader)
    color.py     multiscale dial search, hub-based needle read   (pressureReaderColor)
    status.py    the system status gauge, greyscale; found below the
                 pressure gauge                                  (systemStatusReader)
    status_color.py  the same, multiscale, for colour photos     (systemStatusReaderColor)
    lights.py    the two indicator lights (lights.txt)
    annotate.py  THE picture: both dials marked, both results top right
    photo.py     read_photo(bytes) -> PhotoResult: THE entry point
backend/agent/dronedeck/gauge_worker.py   claims photos from Supabase, reads
                                          each in a child process, writes back
backend/agent/dronedeck/sync/cloud.py     the gauge_* calls (end of the file)
backend/agent/dronedeck/cli.py            `dronedeck gauge PATH [--out DIR]`
backend/agent/dronedeck/gauge_uploads.py  photos uploaded on Control: saved on
                                          this laptop, then sent (section 4b)
backend/agent/dronedeck/api/rest.py       the /gauge/batches routes
desktop/src/pages/control/GaugePhotos.tsx the panel, in Auto and Manual
backend/supabase/migrations/20261123000022_gauge_batches.sql
backend/supabase/migrations/20261124000023_gauge_batches_session_flight.sql
backend/agent/tests/pipeline/test_gauge.py, tests/test_gauge_worker.py,
tests/test_gauge_uploads.py

--------------------------------------------------------------------------------
3. THE FLOW
--------------------------------------------------------------------------------
    browser ── uploads photos, queues the batch ──▶ Supabase
    agent   ── polls ─▶ claims a photo ─▶ downloads ─▶ reads ─▶ writes back ─▶ Supabase
    browser ── watches the batch fill in (realtime) ──▶ each photo and its kPa

The browser never talks to the agent: the laptop with the dongle is not on the
web, and the reader is OpenCV, which Edge Functions cannot run. So the agent
polls, as it does for everything (CLAUDE.md, "the constraint"). THE CATCH, and
it is a real one: photos are read only while an agent is RUNNING AND SIGNED IN
as an operator, somewhere. With none, a batch sits at 'queued'. The page
should say so ("waiting for an agent"), not spin.

--------------------------------------------------------------------------------
4. THE WEB'S CONTRACT  (for whoever builds the page)
--------------------------------------------------------------------------------
Tables public.gauge_batches and public.gauge_images; private bucket
gauge-photos. Every signed-in user reads; OPERATORS write (a viewer's upload is
refused by RLS). Go through web/lib/queries.ts and mutations.ts (CLAUDE.md).

UPLOAD, in this order:
  1. insert into gauge_batches (name?) returning id          status 'uploading'
  2. for each photo, with a client-made uuid `imageId`:
       storage.from('gauge-photos').upload(
         `${batchId}/original/${imageId}.${ext}`, file)       png jpg jpeg heic;
       insert into gauge_images (id, batch_id, filename, original_path)
         values (imageId, batchId, file.name, <that path>)    25 MB each
  3. update gauge_batches set status = 'queued', image_count = N
     where id = batchId                                       <- RELEASES it
Until step 3 the agent leaves the batch alone. If the user closes the tab
mid-upload the batch stays 'uploading' for ever; the page may delete it
(operators may delete batches and photos; images cascade).

READ BACK:
  gauge_batches   status: uploading | queued | processing | done
                  image_count, done_count, failed_count, finished_at
                  progress = done_count / image_count
  gauge_images    status: pending | processing | done | failed
                  kpa           0-600, one decimal; null when state is 'unreadable'
                  state         ok (<=200) | warning (>200, <400) | danger (400-600)
                                | unreadable
                  error         why, in words, when unreadable or failed
                  raw_kpa       the needle's value before the 0-600 check
                                (set when the needle is OFF the scale)
                  system_value  the SYSTEM STATUS gauge, 0-100
                  system_state  ok (<=30) | warning (>30, <70) | danger (70-100)
                                | unreadable
                  system_error, system_raw_value, system_reader,
                  system_dial_diameter_px — the same, under these names.
                  The two gauges are independent: one can be unreadable while
                  the other reads.
                  annotated_path  ONE picture of both gauges, each circled in its
                                band's colour with its needle, and both results
                                in its top right corner; null until read. Show
                                it, not the original. (The page can also show
                                the numbers itself from the columns above.)
                  original_path   the upload
                  dial_diameter_px, width_px, height_px, reader, detail (jsonb:
                  {pressure: {circle, tip, tail}, system: {...}} in photo pixels, if
                  the page draws its own)
  Show a photo from the bucket with createSignedUrl(path, 3600).
  Live: subscribe to postgres_changes on gauge_images (filter batch_id=eq.<id>)
  and gauge_batches; both tables are in the realtime publication.

'unreadable' is a RESULT: the photo opened but no gauge/needle was found (or
the needle is off the scale). 'failed' is the FILE: not an image, or the
reader crashed or timed out. Both end the photo; the batch carries on.

--------------------------------------------------------------------------------
4b. FROM THE DESKTOP APP — REQUIRED AFTER EVERY LANDING
--------------------------------------------------------------------------------
REDESIGN v3 (2026-12-02): the "Reading the photos" window has View results,
which opens the flight's page (Flights › its session › the flight › Results,
where its batches are listed by GET /gauge/batches?flight_id=). Closing the
window while a batch is still being read no longer leaves it unwatched: the
app keeps asking for it as the window did (useBatch, every 2 s) and, when it is
read, shows a corner notice on any page — photos, warnings, danger, failed —
with View results and Dismiss, plus one OS notification (lib/os-notify.ts
announcePhotosRead). Page 9 (2026-12-02): the notice's dot is the WORST result
(worstTone: red for any danger, amber for a warning or an unread photo, green
only when all is well — it was green over "1 danger"); the notice and the OS
notification WAIT while the drone is in the air (the corner is where the
in-flight layout keeps the keys and Hover); and the OS notification is sent
only when DroneDeck is not the window in front. Saving, sending, reading and the REQUIRED rule are
unchanged: the dialog still cannot be closed until the photos are saved or a
reason is given.

OPERATOR TEXT IS PLAIN WORDS (page 8, 2026-12-02). Everything the photo rows
show — a failed photo, an unreadable dial, a batch not yet sent — is words an
operator can act on: no Python class names, errnos, temporary paths, raw
numbers, exit codes or blanks. The detail an engineer needs goes to the
agent's log (and raw_kpa / system_raw_value keep the needle's number).
  - Failures, at the source: photo.py "the file is not a photo DroneDeck can
    open"; gauge_worker.py "the photo reader could not start / stopped without
    an answer / failed"; cli.py _photo_failure, a disk error as its
    description only ("the photo could not be opened: no space left on
    device"). An empty reason still fails, in words.
  - Unreadable dials: the readers keep their terse reasons (the annotated
    picture's label and their tests use them); photo.py operator_reason turns
    them into the gauge_images row's words — "no dial was found in the photo",
    "no needle was found on the dial", "the needle points outside the dial's
    scale".
  - Batch errors: last_error and cloud_error are "Supabase could not be
    reached"; the desktop shows fixed sentences, never the cloud error's text.
  - The desktop (GaugePhotos.tsx plainError) still strips a trailing
    "(…Error)" and falls back to its own words on blank — for rows written
    before this change. No hover with the raw text: an operator cannot act on
    it, and a tooltip is out of reach of the keyboard, screen readers and touch.
  Tests: backend/agent/tests/test_gauge_operator_text.py. The rule itself, for
  every page: design/operator-text.txt (STANDING).

GAUGE PHOTOS ARE AN OPERATOR REQUIREMENT (owner, 2026-11-29). Every mission
and Manual flight that lands OWES its photos; a Hover test owes none (it
inspects nothing). As the flight lands, Session.on_flight_landed tells the
agent, which writes <data dir>/gauge/owed/<flight id>.json
(GaugeUploads.expect). While anything is owed and the drone is on the ground,
the REQUIRED-PHOTOS DIALOG (desktop/src/components/GaugePhotosRequired.tsx)
covers the whole app, on any page, oldest flight first:

  • numbered steps — photograph EACH THING INSPECTED with a phone: a gauge,
    an indicator light, or any other part of the machine (owner, 2026-11-29);
    for a gauge, the pressure gauge AND the status gauge below it in frame.
    Move the photos onto the computer
    however the operator usually does, press Upload photos (HEIC, JPG, PNG,
    25 MB each) — and Upload photos has focus. Worded for any computer: no
    AirDrop, which is Mac-only (owner, 2026-11-29);
  • NO "Later": Escape does nothing, the backdrop is inert, focus stays in;
  • "No photos for this flight…" is the one other way out, discouraged: it
    says photos are required, needs a written reason (5+ characters), and is
    audited (gauge_photos_declined, with the reason);
  • NO OS notification (removed 2026-11-29, owner): the dialog alone
    enforces it, and the app should behave the same on every machine
    without a permission prompt;
  • after the upload it stays open on the progress bar and each photo's
    result until Done; the Control page's panel keeps the 3 most recent
    batches, and can add more photos to the last flight.

PHOTOS OF ANYTHING, READINGS OF GAUGES. Only the two dials are read; a photo
of a light or another part comes back with both gauges 'unreadable', and the
card says "No gauge read … kept with this flight's record. If it shows a
gauge, retake it square to the dial" — not a failure, but a gauge photo that
reads that way is flagged for a retake. The words the operator sees say
"inspection photos"; the code, the tables and the audit actions keep "gauge".

What is owed is kept by the AGENT, so the ask survives End session and an app
restart. (The first build, 2026-11-24, tied the panel to the open session and
put it under the primary End session button: on 2026-11-29 the owner flew a
mission, pressed End session 7 s after landing, and never saw it.)

    GET  /gauge/owed                     the flights still owing photos
    POST /gauge/owed/{flight}/decline    {reason} → audited; 400 without one

    desktop ── POST /gauge/batches {name, session_id, flight_id} ──▶ agent
            ── POST /gauge/batches/{id}/photos?filename=  (raw bytes, one each)
            ── POST /gauge/batches/{id}/release ──▶ the worker is woken
    agent   ── saves each photo under <data dir>/gauge/<batch>/ FIRST, then on
               the worker's pass sends the batch in section 4's order, then
               reads it (gauge_worker.py before_pass)
    desktop ── GET /gauge/batches/{id} every 2 s until done; each read photo's
               picture from GET …/photos/{pid}/annotated (fetched once, then
               cached on this laptop; an <img> cannot send the token, so the
               page makes a blob: URL)

DECISIONS
• Through the agent, not from the desktop to Supabase: the desktop has no
  Supabase client and only the agent talks to the cloud (CLAUDE.md, "the
  constraint"). Rejected: a second Supabase client in the window.
• SAVED ON THIS LAPTOP FIRST, then sent, retried on every worker pass until it
  goes (owner's choice, 2026-11-24): a gauge cannot be photographed again once
  the operator has walked away — the same reason as CLAUDE.md invariant 6.
• One photo per request, as raw bytes: no python-multipart to bundle into the
  frozen agent, and the page can say "Saving photo n of N".
• Linked to the SESSION and the FLIGHT (owner's choice, 2026-11-24; migration
  20261124000023) — with NO foreign keys: a flight's row reaches Supabase
  later, from the outbox, and a key would refuse photos sent before it.
  An id that is not a uuid is sent as null.
• Polled, not realtime: the window has no Supabase client to subscribe with.

INVARIANTS
• A flight stops owing photos when a batch FOR IT is released (submitted),
  not when one is started — an upload abandoned mid-way still owes.
• The landing hook can never stop a landing being recorded: it runs after
  the flight is saved, and a failure in it is logged and swallowed.
• No key pressed in the dialog reaches the flight keys (App.tsx listens on
  the window); releases still pass, so a held key never sticks.
• Releasing (status 'queued') is the LAST write of a send. A batch half sent
  stays 'uploading' in Supabase, where the worker leaves it alone.
• Every send write IGNORES a row already there (upsert ignore_duplicates): a
  retry must never move a released batch back to 'uploading' or reset a photo
  the worker has read. Each photo is marked sent on disk as it goes, so a
  resumed send uploads only what is left.
• A batch still 'collecting' (the page closed mid-upload) is never sent and
  never listed.
• Ids from a URL are checked as canonical uuids before they touch the disk.

THE LABELS are the pipeline's own: per gauge its value and band (OK / Warning
/ Danger), "Unreadable — <error>", or "Failed: <error>" for the file. Bands are
written and shaped, never colour alone.

--------------------------------------------------------------------------------
5. HOW A PHOTO IS READ
--------------------------------------------------------------------------------
read_photo(bytes) decodes at full resolution with EXIF rotation (PNG, JPG,
HEIC), then reads BOTH gauges from it, each independently by the same rules:
  • a SENSOR FRAME — greyscale, at most 1600 px on the long side, the drone
    camera's own PNG — has its crosshair removed and goes to dial.read_gauge;
    if that finds nothing the multiscale reader tries.
  • anything else (a phone's colour photo) goes to color.read_gauge_color.
Both find the dial (a Hough circle with a dark bezel all round), cut it out at
256 px, find the dark arrow-shaped needle, extend it through its tip to the
tick ring, and turn that angle into a value: 0 at -120 degrees from straight up,
full scale at +120. The pressure bands are dial.py's FAULT/WARN constants (danger
400-600 inclusive, warning above 200 and below 400); the system status gauge is
0-100 with status.py's OK_MAX / DANGER_MIN (ok to 30 inclusive, warning above 30
and below 70, danger 70-100 inclusive).
The system status dial is a circle with its BOTTOM CUT OFF, so its bezel is
checked over the upper arc only, and it is looked for in the place below the
pressure dial (2.45 radii down, 0.85 of its radius) when that one is in view.

NO NUMBER HERE WAS RETUNED in the merge: the thresholds, scales and the hub
prior are the scripts' own, measured by their author on their photos
(HUB_PRIOR: median of 92 detections). Known limit, seen while testing: the
circle search can lock onto a bezel's OUTER edge instead of the face (the
colour reader's docstring says so); that reads wrong, not "unreadable".

ONE GAUGE ALONE IN THE PHOTO (2026-12-02, Yordi). An inspector photographs each
gauge up close, one per photo. The first mission's 4 photos showed two faults:
  • A photo of the STATUS gauge alone was read as PRESSURE too: the colour
    pressure finder's all-round bezel cutoff (5 grey levels) let the status
    dial through, its bottom being grey panel, not bezel. Status 37 read
    "223 kPa", status 96 "577 kPa". Now color.find_dial_multiscale skips any
    circle status.is_status_dial calls status-shaped (the status reader's own
    test: top bezel contrast > 35, bottom < 25). Measured: the real pressure
    dial's bottom contrast 85-87, the status dial's 11-16.
  • A photo of the PRESSURE gauge alone took ~3 minutes in the status reader
    and failed the worker's 120 s (section 6), shown as "Failed: the reader took
    longer than 120 s". The time was HoughCircles over the 1400 and 1800 px
    copies (12 s and 32 s per search, three searches per scale) hunting for a
    status dial that was not there. Those copies exist for DISTANT dials (4-14%
    of the height). Now, when one dial is found at the first scale and it is BIG
    (radius >= color.BIG_DIAL, 15% of the height) with no other dial beside
    it, the other reader stops: a dial that big would show the other at the
    same scale. Both readers do this. Distant dials still get the full search.
    The status search also makes each scale's copy and status circles once
    (it made them twice), and dial.weakest_sector measures all its wedges in
    one pass (same numbers to 0.00001 grey levels; checked on 900 circles).
  Before -> after, same 4 photos, pressure | status | seconds:
    IMG_1725 pressure alone   80.6 | none        176 -> 20
    IMG_1735 pressure alone  528.6 | none        160 -> 19
    IMG_1743 status alone    "223" -> none | 37.2   38 -> 8
    IMG_1748 status alone    "577" -> none | 96.2   33 -> 9
  The real readings did not change. NOT checked: the owner's 13 sample photos
  (not in the repo), nor a photo with BOTH gauges in view; run them through
  `dronedeck gauge` before trusting BIG_DIAL further.

--------------------------------------------------------------------------------
6. THE WORKER  (gauge_worker.py)
--------------------------------------------------------------------------------
• Runs in the agent beside the syncer: started in the lifespan, every 15 s,
  idle while no one is signed in. DRONEDECK_RESUME=0 (the tests) keeps it off.
• Each pass first runs `before_pass` — the agent sends the batches uploaded on
  Control (section 4b) — so a released batch is read in the same pass. A
  failure there is logged and never stops the reading. Release wakes the
  worker (trigger) rather than waiting out the 15 s.
• CLAIM is an atomic update that only matches while the photo is 'pending', so
  two laptops never read the same one. A claim older than 15 minutes (the app
  closed mid-read) goes back to 'pending' on the next pass.
• Each photo is read in a CHILD PROCESS — `dronedeck gauge FILE --json` — at a
  lower priority, 120 s at most, one at a time: the same rule as the flight
  pipeline (processing.py), for the same reason (never beside the 50 Hz loop,
  never able to take the radio with it).
• Losing the network mid-photo puts it back to 'pending' — including while
  recording a FAILED photo (fixed 2026-11-24: that path used to leave it
  'processing'); if even that fails it waits for the 15-minute requeue.
• Re-reading: set a photo's status back to 'pending' and its batch to 'queued'.
  The annotated picture is replaced.

--------------------------------------------------------------------------------
7. BY HAND
--------------------------------------------------------------------------------
    dronedeck gauge photo.heic                       # one photo, both gauges
    dronedeck gauge pressurePhotos --out readings    # a folder: <name>_read.png each (one
                                                     #   picture, both results), results.csv
The old contact sheets (--sheet) were dropped: the web shows each photo itself.

--------------------------------------------------------------------------------
8. OWED
--------------------------------------------------------------------------------
• Apply migrations 20261123000022 AND 20261124000023 to the local stack and
  the hosted database (neither is on tmswmgwomoabvftdreeb, checked 2026-11-24),
  then a checks/gauge_check.py in the style of results_check.py (viewer
  refused, anon refused, operator round trip, storage policies).
• Run the reader over the real photo set; record the numbers in an ml/ folder
  like the other stages' MEASUREMENTS.txt.
• Build the sidecar (`pnpm app`): pillow-heif is a new native dependency; the
  selftest now imports it, so a bad bundle fails the build rather than a batch.

--------------------------------------------------------------------------------
9. RELATED
--------------------------------------------------------------------------------
consumed-by       lights.txt
                  lights.py reads the same photo; its result rides in detail.lights
consumed-by       health.txt
                  the gauge states, per photo, are two of the five readings of the fault verdict;
                  the worker's on_batch_done runs the model when a flight's last batch is read
shares-data-with  ../../design/operator-text.txt
                  the standing rule this doc's operator text follows
consumed-by       ../desktop/auto-control.txt
                  the Gauge photos panel under a landed mission's outcome
consumed-by       ../desktop/pages-and-windows.txt
                  the same panel in Manual's column, on the ground
depends-on        ../backend/agent-api.txt
                  the /gauge/batches routes, behind the control token
shares-data-with  ../supabase/data-model.txt
                  gauge_batches (with session_id, flight_id) and gauge_images
shares-data-with  ../backend/offline-sync.txt
                  the same rule: saved on this laptop first, then sent, retried
