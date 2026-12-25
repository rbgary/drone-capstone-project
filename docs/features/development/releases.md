<!--
This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records agent-tests running on Linux, Windows and an Intel Mac.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Rust compiler pin (rust-toolchain.toml)
and why Rust 1.100 turned the Linux install red.
-->

# Releases

Last verified: 2026-12-24 (against the code; the install and the automatic checks weren't run)

There's nothing to download. Everyone installs DroneDeck from a terminal, and each
computer builds its own copy from the code on `main`. This doc covers the install, the
checks that run on GitHub, and the pinned Rust version.

## Status

| Part | Status |
|---|---|
| Installing from a terminal | Working on macOS, Windows and Linux |
| Automatic checks | The install runs on four kinds of computer, and the agent's tests on three |
| The website | Vercel puts it online after every change to `main` |
| Checks for the website | None run on GitHub. Run them yourself before merging |

## How it works

### Installing or updating

```bash
git clone https://github.com/rbgary/drone-capstone-project.git
cd drone-capstone-project
node scripts/install.mjs
```

The install:

1. checks for Node, Python 3.11 or later, Rust, pnpm and the system's build tools, and
   lists everything that's missing at once
2. installs the packages that the project needs
3. packs the agent into one file and
   [checks that it works](../desktop/desktop-app.md#checking-the-frozen-agent)
4. builds the app and installs it, in Applications on a Mac, or for the current user on
   Windows and Linux

To update, run `git pull` and then the same command again.

### How a change reaches everyone

1. Make the change on a branch, and run the [checks](commands.md#checks-before-merging).
2. Open a pull request. Only the repository's owner can merge into `main`.
3. After the merge, the website updates by itself. People with the desktop app get the
   change the next time they update.

### What runs on GitHub

| Workflow | What it does | When it runs |
|---|---|---|
| `desktop-install.yml` | Runs the real install on an Apple silicon Mac, an Intel Mac, Windows and Linux. Then checks that the packed agent can reach the sign-in | A change to `desktop`, `backend/agent`, `scripts`, the Rust version or the workflow |
| `agent-tests.yml` | Runs `ruff`, `mypy` and `pytest` on Linux, Windows and an Intel Mac | A change to `backend/agent` or the workflow |

Both run on pull requests and on `main`, and can be started by hand. If one computer
fails, the others still finish. Nothing is published, and no secrets are needed.

### Main files

| File | What it does |
|---|---|
| `scripts/install.mjs` | The whole install |
| `scripts/setup.mjs` | Checks the tools and installs the packages |
| `backend/agent/packaging/` | Packs the agent and checks the result |
| `.github/workflows/` | The automatic checks |
| `rust-toolchain.toml` | The Rust version |

## Why it's built this way

**Installers were dropped on 2026-09-25.** GitHub used to build them and upload them to
Supabase. A new library made the Windows installer grow from about 32 to 65 MB, over the
50 MB limit, and uploads failed without anyone noticing. Installing from a terminal was
chosen over paying for more space.

**Each computer builds its own copy.** The app then always matches `main`, and it suits
the computer's processor. The packing tool can only build for the kind of computer it
runs on.

**One script for every system.** It's written in Node, which the build needs anyway.
Separate scripts for Windows and Mac would slowly become different.

**The install never replaces a running app.** That copy might be flying a drone. Close
it first, which lands the drone.

**GitHub skips changes that can't affect the app,** such as docs. If something new can
affect the app, add it to the list in the workflow.

### The pinned Rust version

`rust-toolchain.toml` sets Rust to **1.99.1** for this project. Rust 1.100 moved some
build files, and our version of Tauri (the tool that builds the app) then puts the agent
in the wrong folder. Linux installs failed for 11 days before the cause was found.

To use a newer Rust, do both of these in the same pull request:

1. Raise the version in `rust-toolchain.toml`.
2. Update Tauri, in both `Cargo.lock` and `pnpm-lock.yaml`. `tauri-build` 2.7.6 or later
   works with either version of Rust.

## Things to watch out for

- **Install Rust with rustup.** Other copies of Rust, such as Homebrew's, ignore the
  pinned version.
- **Don't give the built app to someone else.** It isn't signed by a known developer,
  and it may only run on the same version of macOS or newer. Have them install it
  themselves.
- **A packed agent can build and still be broken.** It might only fail when a radio is
  plugged in. That's why every build runs `verify_sidecar.py`.
- **Old installers are still in Supabase,** in the `installers` bucket. Nothing links to
  them. They have none of the fixes made since September.
- **Two GitHub secrets are no longer used:** `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY`. The second one ignores every access rule, so the
  repository's owner should delete both.

## Related

- [The desktop app](../desktop/desktop-app.md): what's inside the app, and how the agent
  is packed.
- [Commands](commands.md): the checks to run before merging.
- [Site pages and views](../frontend/site-pages-and-views.md): the setup guide on the
  website, which repeats these steps.
- [Storage and backfill](../supabase/storage-and-backfill.md): the bucket with the old
  installers.
- [Architecture](../architecture.md): the system that is being released.
