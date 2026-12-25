This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). New: the standing rule that every piece of text an
operator sees is plain words — never technical, never blank (redesign v3 review).

================================================================================
OPERATOR TEXT — PLAIN WORDS, NEVER TECHNICAL, NEVER BLANK      (STANDING)
Last verified: 2026-12-02 on redesign-desktop-app-2 — agent ruff, mypy, pytest
(1563 passed); desktop pnpm build, pnpm test; src-tauri cargo test (9 passed);
the harness's startup and gauge frames looked at.
================================================================================

THE RULE (owner, 2026-12-02 — asked for gauge photos, then "across all pages"):
nothing on screen is a Python class name, an error or HTTP code, an errno, a
raw exception's text, a temporary path, an exit code, an API route — or empty.
Every message says what happened in words, and what to do when there is
something to do. The detail an engineer needs is NOT deleted: it goes to the
agent's log (or the shell log), next to the words.

--------------------------------------------------------------------------------
WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/sync/cloud.py        operator_words, _why (the log's)
backend/agent/dronedeck/api/rest.py          the unexpected-error answer
backend/agent/dronedeck/pipeline/runner.py   a stage's failure reason
desktop/src-tauri/src/lib.rs                 describe_exit, exit_detail
desktop/src/lib/agent.ts                     words(), unreachable()
desktop/src/components/ui.tsx                Message, never blank

WHERE THE WORDS ARE MADE — fix at the source, not by filtering the screen
  Agent, unexpected failures   a catch-all logs the exception and returns words:
                               rest.py middleware, checks.py identity,
                               link.py battery test, pipeline/runner.py _why,
                               session.py a failed hover test.
  Agent, Supabase              sync/cloud.py operator_words(e): one of five
                               reasons — storage full · refused (ask the owner)
                               · no connection · sign-in expired · could not be
                               reached. It reads the whole cause chain first: a
                               renewal lost to the Wi-Fi is "no connection".
                               cloud._why stays the LOG's ("APIError 42501",
                               the 2026-11-29 decision — still logged
                               everywhere). Used by the sync status, the
                               flights list, playback and gauge batches.
                               Sign-in messages log their code, not show it.
  Agent, files                 mission/room/geofence/obstacle/point/store,
                               playback, review: "<thing> could not be read: a
                               value is missing or not valid" / "its file is
                               damaged"; the parser's message is logged.
  Agent, gauge photos          pipeline/gauge.md, "Things to watch out for".
  Shell                        lib.rs describe_exit: one plain sentence (the
                               port-in-use case keeps its own); exit_detail —
                               code and last error line — to the shell log.
  Desktop                      lib/agent.ts: an agent refusal is shown as-is
                               when it is words, else the caller's sentence; no
                               route in "did not answer". ui.tsx Message is
                               never blank. "Something went wrong" alone is
                               never the text.

AN INSTRUCTION MUST BE ONE THE OPERATOR CAN FOLLOW (2026-12-02): it names the
page as the app calls it now — "Fly › Auto › ② Position", "Drone › Set up &
health › Base stations" (never the pre-v3 Control, Home or "Set up, step 3") —
and never a tool DroneDeck does not install: not cfclient, which DroneDeck
replaced (safety/flight_guard.py; the Positioning page says the same).

A FLIGHT IS NAMED, AND ENDS, IN WORDS (page 12, 2026-12-02): a mission flight's
program tag ("mission:<id>@r<rev>") is data, never shown — AllFlights.tsx
flightLabel gives the saved mission's name, else the name the tag carries, else
"A mission no longer on this computer" (overriding the PDF's page 13, which fell
back to the tag); "hover-test" reads "Hover test". How it ended is
format.ts flightOutcomeLabel — every flight_guard.Reason, emergency_stop and the
hover test's outcomes in words ("Aborted: base station signal was lost"), used
by All flights, a session's flights and the flight page. A Set up command the
operator copies (… setup --reinstall lighthouse) stays exact: it is typed, not
read.

THE DRONE'S HARDWARE ADDRESS IS NEVER SHOWN (owner, 2026-12-02): the project
flies one drone, so "cf-4a3b2c1d0e9f8a7b" tells an operator nothing. The
identity check says "The drone answered over the radio" (checks.py; the
address stays in its data and in report.hardware_id, which registration and the
session record use), Fly's standby line has none, and a session shows the
operator's name only. If a second drone arrives, give drones a name the
operator chooses — do not bring the address back.

KEEPS ITS DETAIL ON PURPOSE: the agent's log, the shell log, the command-line
tool's output and the audit trail are for engineers. The log FILE PATH is shown
("Log file: …"): it is what an operator sends to whoever supports them.

WHEN ADDING A MESSAGE: write the sentence for the operator first; if it wraps an
exception, log the exception and do not interpolate it ({e}, type(e).__name__,
str(e) of anything but the project's own *Error classes, whose text is
written for the operator). Tests assert the words AND that the detail is in
the log: tests/test_operator_words.py, test_gauge_operator_text.py,
mission/test_plan_read_words.py, and the shell's
a_crash_tells_the_operator_in_words_with_no_code_or_class.

--------------------------------------------------------------------------------
RELATED
--------------------------------------------------------------------------------
shares-data-with  ../features/pipeline/gauge.md
                  the gauge photo half of this rule
consumed-by       ../features/desktop/pages-and-windows.md
                  every page shows these words
