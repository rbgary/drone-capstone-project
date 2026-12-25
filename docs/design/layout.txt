This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3.

================================================================================
LAYOUT — the rule every screen obeys, in both apps
Last verified: 2026-12-02 on redesign/desktop-v3 — every harness section, including the new Settings, Drone, Flights, flight page, reading window and notice, measured at 720/900/1024/1280/1600 in both themes: PASS; self-test FAIL as it must. Before that, 2026-11-19 on docs/no-camera (main 540114c) — re-read against desktop/src/harness.tsx after the camera went: no Camera, Capture or Wi-Fi sections, and no wifi_scan anywhere in desktop/src or src-tauri; NOT re-run in a browser. Before that, 2026-10-24 against desktop/camera-capture — the whole desktop harness
with the new Capture sections, at the five widths, both themes: 10 runs PASS,
the self-test FAIL as it must; screenshots at 720 and 1280 caught Capture
below the fold, which the DOM measurement passed (the Capture page's doc,
deleted with the camera 2026-11-15).
(2026-10-11, against desktop/mission-playback: the whole desktop harness
(desktop/src/measure.ts), with the new Playback sections, at the five desktop
widths, both themes: 10 runs PASS, the self-test FAIL as it must; the Playback
sections alone, inline and full screen: 20 runs PASS, plus screenshots — which
caught a stacked full-screen overlap the DOM measurement passed (see
features/desktop/mission-playback.md). (2026-09-30: the whole harness, 10 runs
PASS; 2026-09-29: the Auto sections, 2-D and 3-D, 20 runs PASS.)
SOURCE: desktop/src/measure.ts
================================================================================

--------------------------------------------------------------------------------
STATUS  (Last verified: 2026-09-29)
--------------------------------------------------------------------------------
  rule      STANDING since 2026-09-29 (design/PREFERENCES.txt) — asked for
            three times by the owner; applied from now on without being asked
  desktop   MEASURED — the layout harness reports every element that crosses
            the viewport, per width and theme
  web       BY EYE — no measuring tool exists for web/ yet; check in a browser
            at its widths until one does

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
Every screen fits every width it can be shown at, in both themes, with nothing
squeezed, overlapping, clipped or scrolling the page sideways. The owner asked
for it three times — "responsive everywhere, small screens first", "the nav
should be a hamburger", and "make the right side very responsive — the tabs
are getting squeezed" — so it is a rule, not a request.

--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
desktop/src/measure.ts        the measurement: overflow per element
desktop/src/harness.tsx       every page with worst-case data; ?measure=1,
                              ?theme=light|dark, ?only=<section>, ?map=2d|3d,
                              ?selftest=1; ?agent=<token>&port=<n>&session=<id>
                              — the session views against a running agent
                              (BROKEN since 2026-10-24: section 4)
desktop/src-tauri/tauri.conf.json   the window's minimum width, 720 px

--------------------------------------------------------------------------------
3. THE RULE
--------------------------------------------------------------------------------
• MEASURE AT THESE WIDTHS, IN BOTH THEMES, BEFORE CALLING UI WORK DONE:
    desktop app   720 · 900 · 1024 · 1280 · 1600 px   (720 is the window's
                  minimum; 1024 is where the Auto monitor squeezed)
    website       390 · 768 · 1024 · 1440 px          (a phone, a tablet, a
                  laptop, a desktop — the site is opened on phones)
  Desktop: the harness at each width with ?measure=1 and each ?theme, plus
  ?selftest=1 once — it must FAIL, or the measurement is not measuring.
  Report the counts. Web: a browser at each width, until a tool exists.
• LAY OUT BY THE CONTAINER'S WIDTH, NOT THE WINDOW'S. A panel sits in split
  columns, full-screen overlays and stacked layouts; the window's width says
  nothing about its own. Use Tailwind's @container / @md: / @4xl: (v4, built
  in). Window breakpoints (sm:, lg:) only for the page's own frame.
  Measured failures this prevents: the battery test's `sm:grid-cols-2` in a
  250 px column ("M1 passed" over "M2 failed"); the attitude readouts'
  two columns beside the instrument in a 294 px monitor.
• NOTHING IS SQUEEZED BELOW ITS CONTENT: things WRAP (a tab strip's actions
  drop under the tabs), then SCROLL SIDEWAYS INSIDE THEIR OWN BOX (the tabs
  themselves), never overlap. min-w-0 on flex and grid children that hold
  text; w-full min-w-0 on a <select>, which is otherwise as wide as its
  longest option.
• SMALL SCREENS FIRST: the thing an operator must reach comes first when
  columns stack (the vitals and Land above the flow), and a side menu folds
  into a drawer rather than shrinking.
• EVERY THEME, ALWAYS: tokens only (CLAUDE.md "Design tokens"); no colour
  claimed to pass contrast without measuring it against its background.

--------------------------------------------------------------------------------
4. INVARIANTS
--------------------------------------------------------------------------------
• A canvas (the Scene, the 3-D room map) is invisible to the DOM measurement:
  screenshot it at the widths as well (?only=<section>).
• A fixed full-screen overlay sits over the whole harness page; measure it in
  its own section (?only=full) so it does not hide the others.
• ?agent= MODE RENDERED A BLANK PAGE (found 2026-11-08). ITS CAUSE IS GONE
  SINCE 2026-11-15: DroneWifiForm and every Wi-Fi page were deleted with the
  camera, and nothing in the window calls wifi_scan any more. NOT re-checked
  in a browser against a real agent — do that before calling it fixed. The
  per-section error boundary below is still worth adding. What it was: Its stand-in Tauri bridge (harness.tsx, the
  __TAURI_INTERNALS__ invoke) answers null to every command but agent_port
  and agent_token. DroneWifiForm (Setup, Drone Wi-Fi — in the harness since
  e25e132, 2026-10-24) calls wifi_scan, gets null rather than an error, and
  reads result.networks: a TypeError in a state update, with no error
  boundary, so React removes the WHOLE harness. The real app is not affected
  — its wifi_scan (src-tauri lib.rs) returns a scan or an error, never null;
  the harness without ?agent= is not either (no bridge: invoke throws, the
  form catches it). Nothing to do with the drone. What is still worth doing:
  a per-section error boundary, so one broken page names itself instead of
  blanking all of them (the wifi_scan stand-in once proposed here has nothing
  left to answer).

--------------------------------------------------------------------------------
5. RELATED
--------------------------------------------------------------------------------
consumed-by       ../features/desktop/pages-and-windows.md
                  the harness, the narrow-column fixes, the sidebar folds
consumed-by       ../features/desktop/auto-control.md
                  the flow's breakpoints, full screen, the room map
consumed-by       ../features/frontend/site-pages-and-views.md
                  the visitor nav and operator bar drawers, folding side menus
consumed-by       ../features/frontend/operator-dashboard.md
                  the signed-in pages, at the same widths and themes
consumed-by       ../features/desktop/mission-playback.md
                  measured at the five widths, both themes, inline and full
                  screen ("Playback ·" sections of the harness)
