# Storage and backfill

Last verified: 2026-12-24 (against the code; the live project's storage wasn't checked)

Supabase stores files in **buckets**, which are separate from the database tables. This
doc lists the buckets, and explains how a flight's file could fill in readings that
didn't upload.

## Status

| Part | Status |
|---|---|
| The five buckets | Created by the migrations |
| Uploading each flight's file | Working |
| Filling in missing readings on the server | Not confirmed. The agent asks for it, but the function isn't in this project |

## How it works

### The buckets

| Bucket | Who can read it | What's in it |
|---|---|---|
| `flight-logs` | Operators | Each flight's readings, as a compressed CSV file named `<flight id>.csv.gz` |
| `gauge-photos` | Anyone signed in | [Gauge photos](../pipeline/gauge.md) and their marked-up copies, up to 25 MB each |
| `portfolio-images` | Everyone | Pictures for the public website, up to 10 MB each |
| `installers` | Everyone | Old installers for the desktop app. Nothing adds to it now |
| `flight-frames` | Operators | Pictures from the camera that the drone used to carry. Nothing uses it now |

Operators can add files to every bucket except `installers`. All of the buckets share
the project's storage limit.

The files in `installers` are out of date: the last ones are from 2026-09-24 (macOS) and
2026-09-21 (Windows). Installers stopped being published on 2026-09-25, because the
Windows one had passed the bucket's 50 MB limit. The app is now
[installed from a terminal](../development/releases.txt).

### Filling in missing readings

This is called the **backfill**. A flight's readings are normally uploaded row by row.
If the laptop is closed before they're all sent, the server could finish the job from
the flight's file:

1. The agent uploads the compressed file to `flight-logs`.
2. It asks the server to run a function called `import-flight-log`.
3. The function reads the file and adds any missing readings.

**The function's code isn't in this project**, so we can't confirm that it exists on the
live project or what it does. If it doesn't exist, nothing is lost: the agent notes that
the request failed, and
[uploads the missing readings itself](../backend/offline-sync.md#a-flights-readings) the
next time it's online.

If you write the function, put it in `backend/supabase/functions/`. It needs to:

- add readings by flight and row number, and skip the ones that are already there
- keep the `point_id` column, which says which inspection point a reading belongs to

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/sync/cloud.py` | Uploads the files and asks for the backfill |
| `web/lib/upload.ts` | Uploads pictures for the public website |
| `web/lib/installers.ts`, `web/components/ui/download-buttons.tsx` | Download buttons. Kept in case installers come back |

The buckets are created in migrations 0005 (`installers`), 0006 (`flight-logs`), 0007
(`portfolio-images`), 0011 (`flight-frames`) and 0022 (`gauge-photos`).

## Why it's built this way

**The laptop saves first and uploads second.** Saving to the laptop doesn't depend on
the internet, and a flight can't be repeated.

**One file is enough for the backfill.** A flight on a full battery makes about 470 KB,
or 250 KB compressed. That's one quick upload before the laptop is closed.

**The function runs on the server, with the secret key.** The agent can't have that key,
because it's part of the desktop app.

**Only an administrator can replace installers.** `installers` has no rule for adding
files. If operators could replace an installer, they could send any program to everyone
who downloads it.

## Things to watch out for

- **Files have their own access rules.** A rule on a table doesn't protect a bucket.
  Bucket rules are on `storage.objects`.
- **Never put anything private in a public bucket.** Anyone with the link can open the
  file, and a link can't be cancelled.
- **A full bucket must not stop readings from uploading.** The file waits on the laptop
  while the rows are sent. See
  [When file storage is full](../backend/offline-sync.md#when-file-storage-is-full).

## Related

- [Offline sync](../backend/offline-sync.md): when the agent uploads, and what it does
  after a failure.
- [Gauge photos](../pipeline/gauge.md): the photos in `gauge-photos`.
- [Portfolio](../frontend/portfolio.md): the pictures in `portfolio-images`.
- [Gallery](../frontend/gallery.md): the removed albums, whose pictures are kept there too.
- [Access rules](rls-and-grants.md): the same idea, for tables.
- [Data model](data-model.md): the tables beside these files.
- [Releases](../development/releases.txt): how the app is installed now.
