<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.
-->

# Gallery (removed)

Last verified: 2026-12-24 (against the code; the live database and storage weren't checked)

The public website used to have albums of photos and videos. The gallery was removed on
2026-12-05, because most of its photos were stock pictures.

## Status

Removed from the website. The addresses `/gallery` and `/gallery/<name>` now go to the
home page, and `/admin/gallery` goes to `/admin`.

## What's kept

- **The tables** `gallery_albums` and `gallery_items`, with all of their rows
- **The pictures**, in the `gallery/` folder of the `portfolio-images` bucket. One is
  missing since the database moved: `gallery/in-the-greenhouse/06.jpg`
- **The script that filled it**, `backend/supabase/seed/gallery.py`
- **The access rules**: everyone can read published albums, and only operators can read
  drafts or change anything

There were five albums. Two had real content: 10 photos of the kit (also in
`web/public/hardware/`) and three videos from Bitcraze, the company that makes the
drone. The other three were stock photos from Unsplash.

## Bringing it back

1. Restore the pages, the album editor and their queries from Git, from before they were
   removed.
2. Remove the gallery redirects from `web/next.config.ts`.
3. Replace the stock photos.

These choices are worth keeping:

- **Videos are links to YouTube**, and load only when someone presses play. The player
  is heavy and tracks visitors.
- **Each photo's width and height are saved with it**, so the page doesn't jump while
  photos load.
- **Deleting an album deletes its rows too**, but not the files.
- **Only add photos that can be public forever.** Anyone with the link can open them,
  and a link can't be cancelled.

## Related

- [Portfolio](portfolio.md): the projects and team, which use the same bucket.
- [Site pages and views](site-pages-and-views.md): the pages that are on the website
  now.
- [Data model](../supabase/data-model.md): the two tables.
- [Storage and backfill](../supabase/storage-and-backfill.md): the bucket.
