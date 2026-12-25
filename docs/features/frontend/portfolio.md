# Portfolio: projects and team

Last verified: 2026-12-24 (against the code; the live content wasn't checked)

The website used to have public pages for the project's parts and for the team. Both
were removed on 2026-12-09, but operators can still edit their content. This doc
explains what's left, and what to know before deleting it or bringing it back.

## Status

| Part | Status |
|---|---|
| Public project pages (`/projects`) | Removed. They were class planning, and out of date. Their addresses go to the home page |
| Public team pages (`/team`) | Removed. Their addresses go to the home page |
| Editing projects (`/admin/projects`) | Still works, but visitors can't see the result |
| Editing the team (`/admin/team`) | Still works, but visitors can't see the result |

**Left to do:** delete the project pages and their editor together. Comments in the code
mark what belongs together, starting in `web/next.config.ts`.

## How it works

### Editing a project

A project has a title, summary, cover picture, team and a long text (the **write-up**).
It's a draft until it's published. The write-up uses an editor called BlockNote, and is
saved in `projects.content`.

Pictures that are pasted into the write-up are uploaded, and the text then points to the
uploaded copy. [Site pages and views](site-pages-and-views.md#saving-safely) explains
how unsaved work is protected.

### Editing the team

Only the name, role and picture can be edited. The `team_members` table still has
columns from an older version, such as a biography, hobbies and links. Saving keeps
what's in them.

### The scripts that filled the pages

These are in `backend/supabase/seed/`. They need the project's secret key, so only run
them on your own computer, and never save the key in the project.

| Script | What it writes |
|---|---|
| `dronedeck_projects.py` | The overview and one page per part. It only shows its plan unless you add `--apply` |
| `portfolio.py` | The first team list and starter projects |
| `team_profiles.py` | Made-up profiles for the old team pages |

**There's no reason to run them again.** The text was edited on the website afterwards,
and they would replace it with older text. `portfolio.py` matches people by name, so it
would also add a second copy of anyone whose name was changed.

### Main files

| File | What it does |
|---|---|
| `web/app/admin/projects/`, `web/app/admin/team/` | The two editing pages |
| `web/components/admin/ProjectEditor.tsx`, `TeamManager.tsx` | Their forms |
| `web/components/editor/BlockEditor.tsx`, `web/lib/blocknote/` | The write-up editor, and turning a write-up into a web page |
| `web/lib/upload.ts` | Uploads pictures: images only, up to 10 MB |
| `web/lib/team-profile.ts` | Checks a team member's details before saving |
| `web/app/(public)/projects/`, `web/components/portfolio/` | The removed project pages |
| `web/components/site/PartCards.tsx` | The removed cards on the home page |

## Why it's built this way

**The editor was copied from another project** (`doctor-portfolio`), which isn't part of
this one. Comments that start with `../doctor-portfolio` refer to it.

**Public pages show nothing if a table is missing.** The website can go live before its
migration is applied, and a visitor shouldn't get an error page. Editing pages do show
the error, because an operator needs to know.

**Publishing again keeps the first date**, so fixing a mistake doesn't change when a
project was published.

## Things to watch out for

- **Only operators may write `projects.content`.** It's put into the page as HTML, so
  anyone who can change it could run code in a visitor's browser.
- **The write-up editor only works in the browser.** `@blocknote/server-util` must also
  stay in `serverExternalPackages` in `web/next.config.ts`, or the website won't build
  properly.
- **Saving a team member doesn't check that anything changed.** Without permission, the
  database changes nothing and reports no error, so the form could say "Saved" when it
  wasn't. Saving a project does check. See `updateMember` in `web/lib/mutations.ts`.
- **Everything uploaded is public**, and can't be made private again.
- **Pictures only load from this project's Supabase address.** Any other address must be
  added to `web/next.config.ts`.
- **Keep `web/public/projects/`** if you still want the project pictures. The redirects
  leave these files alone.

## Related

- [Site pages and views](site-pages-and-views.md): the public pages, and how editing
  works.
- [Gallery](gallery.md): another part that was removed.
- [Access rules](../supabase/rls-and-grants.md): what makes these pages safe to edit.
- [Data model](../supabase/data-model.md): the tables.
- [Storage and backfill](../supabase/storage-and-backfill.md): the `portfolio-images`
  bucket.
