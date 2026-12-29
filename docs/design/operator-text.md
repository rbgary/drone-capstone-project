<!--
This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). New: the standing rule that every piece of text an
operator sees is plain words — never technical, never blank (redesign v3 review). -->

# Text rules

Last verified: 2026-12-24 (against the code; the agent's gauge photo tests and the
desktop's own tests weren't run)

Everything an operator reads must be in plain words. An operator is the person flying
the drone, and may not be a developer. This is a standing rule for every page.

## The rule

A message says what happened and, if there is something to do, what to do next. It never
shows:

- the name of a Python class, or the text of a raw error
- an error code, such as an HTTP status or an exit code
- an address inside the agent, or the path of a temporary file
- an empty box

**Don't throw the technical details away.** Write them to the agent's log or the desktop
app's log, so that a developer can find them.

## Writing a message

1. Write the sentence for the operator first.
2. If it comes from an error, log the error, and don't put its text in the sentence. In
   Python, that means no `{e}`, `str(e)` or `type(e).__name__`. The project's own
   errors, such as `PlanError`, are the exception, because their text is written for
   operators.
3. Test both parts: the operator sees the words, and the log has the details.

"Something went wrong" is never enough by itself.

### Instructions

An instruction must be something the operator can do. Name the page as the app names it
today, such as "Fly › Auto › ② Position" or "Set up & health › Base stations". Never
send them to a tool that DroneDeck doesn't install, such as Bitcraze's `cfclient`.

A command to copy into a terminal stays exactly as it is, because it's typed, not read.

### Flights

- **A flight has a name, not a code.** A mission flight is stored with a code such as
  `mission:<id>@r<rev>`. Show the saved mission's name, or else the name stored in the
  code. If there's neither, show "A mission no longer on this computer". `flightLabel`
  in `desktop/src/pages/sessions/AllFlights.tsx` does this.
- **How it ended is in words too**, such as "Aborted: base station signal was lost".
  `flightOutcomeLabel` in `desktop/src/lib/format.ts` has the wording for each reason.

### The drone's address

**Never show the drone's hardware address.** The project has one drone, so the address
tells an operator nothing. It's still saved with the drone and the session. If there is
ever a second drone, let the operator give each one a name instead.

## Where the words are written

Fix a message where it's created. Don't filter it on the page.

| Where it comes from | What handles it |
|---|---|
| An unexpected error in the agent | `backend/agent/dronedeck/api/rest.py` logs it and answers in words. The checks, the battery test and the hover test do the same |
| A step of the data pipeline | `_why` in `backend/agent/dronedeck/pipeline/runner.py` |
| Supabase | `operator_words` in `backend/agent/dronedeck/sync/cloud.py` |
| A room, mission or recording that can't be read | The code that reads it, for example "the mission could not be read: a value is missing or not valid" |
| Gauge photos | See [Reading gauge photos](../features/pipeline/gauge.md#things-to-watch-out-for) |
| The agent stopping | `describe_exit` in `desktop/src-tauri/src/lib.rs` writes the sentence, and `exit_detail` writes the log |
| The desktop app | `desktop/src/lib/agent.ts` shows the agent's own words, or a sentence for that action if there are none. `Message` in `desktop/src/components/ui.tsx` is never blank |

`operator_words` gives one of five reasons: storage is full, Supabase refused, there's
no connection, the sign-in has expired, or Supabase couldn't be reached. It looks at the
whole chain of errors first, so a sign-in that couldn't be renewed because the Wi-Fi
dropped is reported as a connection problem.

`cloud.py` also has its own `_why`, which gives details such as "APIError 42501". That
one is only for the log.

## What stays technical

The logs, the `dronedeck` commands and the audit trail are for developers, so they keep
the details. The path of the log file is also shown to operators, because it's the file
they send when they need help.

## Not done yet

Three messages still break these rules:

- Two messages about base station channels say "Drone › Set up & health › Base
  stations". The sidebar no longer has a "Drone" entry, so they should start at "Set up
  & health". They are in `backend/agent/dronedeck/safety/flight_guard.py` and
  `backend/agent/dronedeck/flight/position_stages.py`.
- If a mission report's verdict can't be saved or read, the page can show an error code,
  such as "APIError 42501". The two `/health/flights` functions in
  `backend/agent/dronedeck/api/rest.py` should use `operator_words`.

## Testing a change

```bash
cd backend/agent && source .venv/bin/activate
pytest tests/test_operator_words.py tests/test_gauge_operator_text.py \
       tests/mission/test_plan_read_words.py
```

`cargo test` in `desktop/src-tauri` checks the message for when the agent stops.

## Related

- [Reading gauge photos](../features/pipeline/gauge.md): the messages about photos.
- [Pages and windows](../features/desktop/pages-and-windows.md): the pages that show
  these messages.
- [Layout rules](layout.md): how the same pages must fit.
- [Preferences](PREFERENCES.md): the list of standing rules.
