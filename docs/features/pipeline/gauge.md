<!--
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
-->

# Reading gauge photos

Last verified: 2026-12-24

The drone has no camera, so after each flight a person photographs the equipment
with a phone and uploads the photos in the desktop app. DroneDeck then reads two
gauges from each photo:

- the **pressure gauge**, from 0 to 600 kPa
- the **system status gauge**, from 0 to 100, which sits below it

Each photo comes back as one marked picture showing both readings. The same photos
are also searched for the machine's two [indicator lights](lights.md).

This is separate from the [data pipeline](data-pipeline.md), which works on sensor
readings.

## Status

| Part | State |
|---|---|
| Reading photos, on the laptop | Finished |
| Uploading and viewing photos in the desktop app | Finished |
| Database tables and photo storage | Finished, and in place on the hosted project |
| Uploading or viewing photos on the website | **Not built.** The database is ready for it: see [Uploading from somewhere else](#uploading-from-somewhere-else) |

Still to do or confirm:

- **Accuracy hasn't been measured.** Nobody has compared the readings with known
  values over a full set of real photos. In one set of 31, no photo of the
  machine's front gave a gauge reading, and photo `IMG_2161` read 365 kPa when the
  needle looked closer to 300.
- **Photos showing both gauges** haven't been checked since the search was made
  faster on 2026-12-02. The four photos used to check that change each showed one
  gauge.
- **There is no database check script** for the photo tables, unlike the results
  tables.

## How it works

```
desktop app → agent saves the photos on this laptop → Supabase
Supabase → agent reads each photo → Supabase → desktop app shows the readings
```

The agent is the DroneDeck program that runs on the laptop. Photos are only read
while an agent is running somewhere with an operator signed in. Until then they
wait in the queue.

### What a reading means

| | OK | Warning | Danger |
|---|---|---|---|
| Pressure (kPa) | 0 to 200 | Between 200 and 400 | 400 to 600 |
| System status | 0 to 30 | Between 30 and 70 | 70 to 100 |

Two other outcomes are possible, and they mean different things:

- **Unreadable** is about one gauge. The photo opened, but that gauge or its needle
  wasn't found, or the needle was off the scale. The other gauge may still be read.
- **Failed** is about the whole photo. The file wasn't an image, or the reader
  stopped or took longer than 120 seconds. The other photos carry on.

### Photos are required after a flight

Every mission and Manual flight that lands needs inspection photos. A Hover test
doesn't, because it doesn't inspect anything. While photos are missing and the
drone is on the ground, a window covers the whole app. There are only two ways past
it:

1. **Upload photos.** They can show a gauge, a light or any other part of the
   machine. HEIC, JPG and PNG files up to 25 MB are accepted, with at most 100 in
   one upload.
2. **Record that there are none.** This needs a written reason, which is saved in
   the [audit trail](../backend/audit-trail.md) with the operator's name.

The agent remembers which flights still need photos, so ending the session or
restarting the app doesn't clear the request.

After uploading, the window shows each photo as it is read. If it is closed early,
a notice appears when reading finishes. The notice takes the colour of the worst
gauge result, and waits until the drone is on the ground. A red indicator light doesn't
change its colour yet. A computer notification is also sent if DroneDeck isn't the
window in front.

The results are on the flight's page in the desktop app. The Fly page also
shows the three most recent uploads.

### How a photo is read

1. The photo is opened at full size and turned the right way up.
2. The reader looks for a round dial with a dark rim. The status dial is cut off at
   the bottom, so only its upper rim is checked. It is looked for below the
   pressure dial first.
3. In a colour photo, the dial must also have a green and red scale band. Otherwise
   it isn't a gauge, and is ignored.
4. The reader finds the dark needle and turns its angle into a value.
5. Both gauges are marked on one picture, with the results in the top right corner.

Small greyscale images are treated as frames from the camera the drone used to
carry. Their crosshair is removed first, and a simpler reader is tried.

### How the queue works

The worker in the agent looks for photos every 15 seconds, and straight away after
an upload. It first sends any photos saved on the laptop, then reads what is
waiting, one photo at a time. Each photo is read in a separate, low-priority
program, so that a slow or broken photo can't affect a flight.

A photo is claimed before it is read, so two laptops never read the same one. If
the app closes partway through, the photo goes back in the queue after 15 minutes.

To read a photo again, set its `status` to `pending` and its batch's to `queued`.

### Uploading from somewhere else

A batch is one upload of one or more photos. The desktop app goes through the agent,
which writes to Supabase in the order below. A future website page would need to do
the same:

1. Insert a row in `gauge_batches`. Its status starts as `uploading`.
2. For each photo, create an ID, upload the file to the private `gauge-photos`
   bucket as `<batch id>/original/<photo id>.<extension>`, then insert its row in
   `gauge_images`.
3. Set the batch's `image_count`, and its status to `queued`. Nothing is read before
   this step.

To show the results:

- Read the values and states from `gauge_images`. The columns are described in
  `backend/supabase/migrations/20261123000022_gauge_batches.sql`.
- Show the picture at `annotated_path`, using a signed URL because the bucket is
  private.
- Progress is `done_count` out of `image_count` on the batch. Both tables support
  live updates.
- If a batch stays `queued`, say that it is waiting for an agent.
- If the page is closed before step 3, the batch stays `uploading` and is never
  read. An operator can delete it.

Everyone who is signed in can view photos, but only operators can upload them.

### Reading photos by hand

```bash
dronedeck gauge photo.heic                  # one photo
dronedeck gauge photos/ --out readings/     # a folder: marked pictures and results.csv
```

### Main files

Paths are in `backend/agent/dronedeck/` unless they say otherwise.

| File | What it does |
|---|---|
| `pipeline/gauge/photo.py` | The starting point: reads one photo |
| `pipeline/gauge/dial.py`, `color.py` | Read the pressure gauge, in greyscale and in colour |
| `pipeline/gauge/status.py`, `status_color.py` | Read the system status gauge |
| `pipeline/gauge/band.py` | Checks for the green and red scale band |
| `pipeline/gauge/reticle.py` | Removes the old camera's crosshair |
| `pipeline/gauge/lights.py` | Reads the [indicator lights](lights.md) |
| `pipeline/gauge/annotate.py` | Draws the marked picture |
| `gauge_worker.py` | The queue |
| `gauge_uploads.py` | Saves uploads on the laptop, sends them, and tracks which flights need photos |
| `api/rest.py` | The `/gauge/...` routes |
| `desktop/src/components/GaugePhotosRequired.tsx` | The required-photos window |
| `desktop/src/pages/control/GaugePhotos.tsx` | The upload and results shown on the Fly page |

## Why it's built this way

- **Reading happens on the laptop.** The reader uses OpenCV, an image library that
  can't run in Supabase's cloud functions.
- **Photos are saved on the laptop before they are sent.** The operator may have
  left the equipment by the time an upload fails, so a photo must never be lost.
  Sending is retried until it works.
- **The window can't be put off until later.** The first version was only a panel on the
  Fly page. An operator flew a mission, ended the session 7 seconds after
  landing, and never saw it.
- **A batch isn't formally linked to its flight in the database.** It stores the
  flight's ID, but photos can arrive before the flight's own record. A strict link
  would refuse them.
- **The gauge limits come from the original reading scripts.** They were not
  changed when the scripts were combined into this reader.
- **A large dial stops the search early.** The reader normally searches larger and
  larger copies of a photo to find distant dials. A close-up of one gauge took up
  to 3 minutes that way, and failed. If a large dial is found alone, the second
  gauge would have been visible too, so the search ends. Those photos now take
  about 20 seconds.
- **Status dials are recognised by their shape.** Close-ups of the status gauge were
  once read as pressure as well, giving false values such as 577 kPa. The pressure
  reader now skips dials with a cut-off bottom.

## Things to watch out for

- **A wrong reading is possible, not only a missing one.** The search can lock onto
  the outer edge of a dial's rim instead of its face, which gives a wrong value.
- **Marking the batch as `queued` must be the last step of sending.** Earlier, the
  worker could read half an upload.
- **Sending again must not overwrite existing rows.** Otherwise a retry could reset
  photos that have already been read.
- **A flight needs photos until an upload is submitted**, not just started. An
  upload left partway is never sent.
- **Recording a landing comes first.** If the photo request fails, the error is
  logged and the landing is still saved.
- **Keys pressed in the window must not reach the flight controls.** Key releases
  still do, so that a held key can't get stuck.
- **Messages for operators use plain words.** Technical details go in the agent's
  log. [Operator text](../../design/operator-text.md) has the full rule.

## Testing a change

```bash
cd backend/agent && source .venv/bin/activate
pytest tests/pipeline/test_gauge.py tests/test_gauge_worker.py \
       tests/test_gauge_uploads.py tests/test_gauge_owed.py tests/test_gauge_operator_text.py
```

These tests draw their own dials, because no real photos are kept in this
repository. If you change how a dial is found, also try it on real photos with
`dronedeck gauge`.

## Related

- [Indicator lights](lights.md): read from the same photos.
- [Fault verdict](health.md): uses the readings, and runs once a flight's photos
  have all been read.
- [Operator text](../../design/operator-text.md): the rule for wording messages.
- [Auto mode](../desktop/auto-control.md) and
  [pages and windows](../desktop/pages-and-windows.md): where the photos appear in
  the desktop app.
- [Agent API](../backend/agent-api.md): the `/gauge/...` routes.
- [Audit trail](../backend/audit-trail.md): records uploads, and the reason when
  there are no photos.
- [Offline sync](../backend/offline-sync.md): follows the same rule of saving on
  the laptop first.
- [Data model](../supabase/data-model.md): the photo tables.
- [Storage and backfill](../supabase/storage-and-backfill.md): the bucket that holds the
  photos.
