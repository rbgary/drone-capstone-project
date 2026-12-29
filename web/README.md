# DroneDeck website

This is the website for DroneDeck, an indoor inspection system built around a small
drone. It has two parts:

- **Public pages** that explain the project and how to set it up.
- **A dashboard** for people with an account. It shows flights, sessions, readings and
  what the data processing found.

The website never controls the drone. Only the computer with the USB radio can do that,
using the desktop app in `desktop/`. The desktop app's agent saves flight data to a
Supabase database, and this website reads it from there.

It's built with Next.js 16, React 19 and Tailwind CSS 4.

## Running it on your computer

You need Node and pnpm. From the project's root folder:

```bash
cd web
pnpm install
pnpm dev
```

Then open <http://localhost:3000>.

### Connecting to the database

The public pages work without any settings. To sign in and see the dashboard, create a
file called `web/.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<public key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

The first two values are in the Supabase dashboard. **Only ever use the public key
here.** Anything that starts with `NEXT_PUBLIC_` is sent to every visitor's browser, and
the secret key skips all of the database's access rules.

New accounts can look at data but not change it.
[Accounts and roles](../docs/features/supabase/accounts-and-roles.md) explains how to
make someone an operator.

## Checking a change

Run all three before you share a change:

```bash
pnpm typecheck
pnpm lint
pnpm build
```

Use `pnpm typecheck` rather than running `tsc` yourself. It first generates some types
that the pages need, and `tsc` fails on a fresh copy of the project without them.

## Where things are

| Path | What's in it |
|---|---|
| `app/(public)/` | The home page and the setup guides |
| `app/login/`, `app/auth/` | Signing in |
| `app/app/` | The dashboard |
| `app/admin/` | The pages for editing the website's text |
| `components/` | The parts that pages are built from |
| `lib/queries.ts` | Everything that pages read from the database |
| `lib/mutations.ts` | Changes that people make to the database, such as edits in the admin pages |
| `types/database.ts` | The database's tables as TypeScript types |

Some pages have been removed, but a few of their components are still here. Their
comments say when something is unused.

## Publishing it

Vercel publishes the website whenever `main` changes. In Vercel, the project's **Root
Directory must be `web`**. Without that, Vercel finds the drone's agent instead and tries
to publish it, which fails. The three settings above must also be set in Vercel.

## Read more

- [All documentation](../docs/README.md)
- [Site pages and views](../docs/features/frontend/site-pages-and-views.md)
- [Operator dashboard](../docs/features/frontend/operator-dashboard.md)
- [Data model](../docs/features/supabase/data-model.md)
