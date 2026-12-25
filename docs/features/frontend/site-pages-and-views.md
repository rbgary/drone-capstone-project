# Site pages and views

Last verified: 2026-12-24 (against the code; the live site and its saved text weren't checked)

This doc covers the public website: its pages, how operators edit the text without
changing code, and how visitors move between the public site and the dashboard.

## Status

Working. The website was made much smaller on 2026-12-05 and 2026-12-09. These pages
were removed, and their old addresses still go somewhere useful:

| Removed page | Goes to |
|---|---|
| `/projects`, `/team` and the pages under them | The home page |
| `/gallery` and its albums | The home page |
| `/apps` and its pages | The matching setup page |

**Left to do:** the home page's form at `/admin/pages/home` still has fields for parts
that were removed, such as the numbers, part cards and roadmap. Changing them does
nothing. The text for the first button also does nothing, because the button now always
says "Set up the system".

## How it works

### The public pages

| Page | What's on it |
|---|---|
| `/` | The name, what the project is, a photo, and links to the setup guides and dashboard |
| `/setup` | A card for each of the two parts: the desktop app and the dashboard |
| `/setup/desktop-app`, `/setup/dashboard` | A guide for each part |
| `/setup/hardware` | Photos of the kit and what each piece does |

The menu has **Overview** and **Set Up**. Below 1024 px wide, it folds into a drawer.

### Visitors and operators

The site has two sides: the public pages, and the signed-in side (`/app` and `/admin`).

- Signing in brings you back to the page you were on. It doesn't move you to the
  dashboard.
- **Dashboard** in the menu opens the signed-in side. If you aren't signed in, you sign
  in first and then go straight there.
- **View site** in the sidebar goes back to the public pages.
- Signing out takes you to the home page.

Everyone with an account can open `/app`. Only operators can open `/admin`.

### Editing the text

Operators edit the public pages at `/admin/pages`. The original text is in the code, in
`web/lib/site-content.ts`. When a page is edited, its text is saved in the `site_pages`
table and replaces the original. **Reset to original** deletes the saved copy.

To make something new editable:

1. Add a field to the page in `PAGE_SPECS`, and its text to `PAGE_DEFAULTS`.
2. Show it on the page with `text()`, `strings()`, `items()` or `flag()`.

The form at `/admin/pages` adds the field by itself.

### Changing the original text

A saved copy hides later changes to the original text. A new field still appears,
because the saved copy doesn't have it. After changing the text in the code, either
reset the page at `/admin/pages`, or set `defaultsRevised` on it. Saved copies from
before that date are then ignored. The home page uses this.

### The setup guides

Each step can have a list of what you need, and a list of commands with a copy button.
Put one command on each line and don't join them with `&&`. If a joined line fails
halfway, the reader can't tell which part ran.

The two parts are listed in `web/lib/products.ts`. Neither has a download, because the
app is [installed from a terminal](../development/releases.md). The code for download
buttons is kept.

### Saving safely

An operator once lost a page of writing when a save failed. Now:

- **Unsaved work is kept in the browser** for a week. When you come back, the editor
  offers to restore it.
- **A failed save never closes the editor.** `attempt()` in `web/lib/save.ts` turns
  every failure into a message in plain words.
- **Pasted pictures are uploaded separately.** Inside the text, they made it too big to
  save. One save can hold 4 MB, and the editor stops a project's write-up at 3.5 MB.
- **A page that fails to load has a Try again button.**

### Light and dark

The site follows the computer's setting until someone presses the sun or moon button.
The choice is saved in the browser, and applied before the page appears so that it
doesn't flash.

### Main files

| File | What it does |
|---|---|
| `web/lib/site-content.ts` | The fields, the original text, and the check on everything saved |
| `web/lib/products.ts` | The two parts that have a setup guide |
| `web/lib/routes.ts` | Every address, the menu, and the check on where sign-in may send you |
| `web/next.config.ts` | Where old addresses go |
| `web/middleware.ts` | Asks for a sign-in on `/app` and `/admin` |
| `web/components/admin/PageEditor.tsx`, `EditorBar.tsx` | The form, and the bar with the Save button |
| `web/components/admin/useDraft.ts`, `web/lib/save.ts` | Protect unsaved work |
| `web/components/operator/OperatorShell.tsx` | The frame around `/app` and `/admin` |
| `web/lib/layout.ts` | The width of every public page |
| `web/lib/theme.ts` | Light and dark |

## Why it's built this way

**The original text is in the code.** If the database can't be reached, visitors still
see a complete page.

**Text is plain, with no formatting.** Free HTML would have to be cleaned before it's
safe on a public page.

**Every public page has the same width.** The edges then line up with the menu. Long
text is kept to a narrower column inside it.

**The agent isn't on the setup page.** It's part of the desktop app, so nobody installs
it separately.

## Things to watch out for

- **All page text must go through `normalizeContent`.** It drops unknown fields, limits
  lengths, and only allows pictures from this site or an `https` address.
- **Check where sign-in may send people with `safeNext`.** Without it, a harmful link
  could send someone to another site after they sign in.
- **Give wide tables `[contain:paint]`.** Without it, a table that scrolls inside its
  own box still made the whole page too wide on phones.
- **Colour is never the only sign.** Status labels always include the word.

## Testing a change

From `web/`, run `pnpm typecheck`, `pnpm lint` and `pnpm build`. Then look at the page
at 390, 768, 1024 and 1440 px, in light and dark. Nothing should scroll sideways.

## Related

- [Operator dashboard](operator-dashboard.md): the signed-in pages under `/app`.
- [Portfolio](portfolio.md): the projects and team, which are edited in the same place.
- [Gallery](gallery.md): the albums that were removed.
- [Accounts and roles](../supabase/accounts-and-roles.md): who can sign in and edit.
- [Data model](../supabase/data-model.md): the `site_pages` table.
- [Releases](../development/releases.md): the install steps that the setup guide
  repeats.
- [Layout rules](../../design/layout.txt): the screen sizes and themes that every page
  must fit.
- [Architecture](../architecture.md): how the website fits into the whole system.
