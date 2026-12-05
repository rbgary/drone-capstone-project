// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Set up & health and Live sensors are two sidebar entries, listed with Fly.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: Fly, Missions, Flights, Drone, and Settings at the foot.

/**
 * The window's navigation.
 *
 * Copy-adapted from `web/components/operator/nav-items.ts` — same shape (24×24
 * path data, groups with a label, the most-specific-match helper), the desktop
 * app's own pages. The two products navigate the same way on purpose.
 *
 * `Page` is imported as a type only, so this does not create a cycle with
 * App.tsx — the same thing HomePage.tsx already does.
 */

import type { Page } from "@/App";

export type NavItem = { key: Page; label: string; icon: string };
export type NavGroup = { label: string; items: NavItem[] };

/**
 * Redesign v3 (2026-12-02): places named for what the operator wants to do.
 * The pages under them are the same ones as before — Fly is Home and Control,
 * Missions is Auto's mission list and editor, Flights is Sessions and
 * Playback. Settings sits at the foot of the rail (Sidebar.tsx), not in this list.
 *
 * The drone's two pages are two entries of their own, in the same list
 * (2026-12-05): as one "Drone" entry with a toggle inside, Live sensors was
 * easy to miss.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "",
    items: [
      { key: "fly", label: "Fly", icon: "M5 1.7999999999999998a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M19 1.7999999999999998a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M5 15.8a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M19 15.8a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M10 10h4v4h-4z M7.2 6.4l3.4 3.4-.8.8-3.4-3.4z M16.8 6.4l.8.8-3.4 3.4-.8-.8z M7.2 17.6l3.4-3.4.8.8-3.4 3.4z M16.8 17.6l-3.4-3.4.8-.8 3.4 3.4z" },
      { key: "missions", label: "Missions", icon: "M6 15a3 3 0 110 6 3 3 0 010-6zm12-12a3 3 0 110 6 3 3 0 010-6zM11 5h4v2h-4a2 2 0 000 4h2a4 4 0 010 8H9v-2h4a2 2 0 000-4h-2a4 4 0 010-8z" },
      { key: "flights", label: "Flights", icon: "M4 5h16v2H4V5zm0 5h16v2H4v-2zm0 5h10v2H4v-2z" },
      { key: "setup", label: "Set up & health", icon: "M8 6h8a2 2 0 012 2v8a2 2 0 01-2 2H8a2 2 0 01-2-2V8a2 2 0 012-2zm1 3v6h6V9H9zM9 2h2v3H9V2zm4 0h2v3h-2V2zM9 19h2v3H9v-3zm4 0h2v3h-2v-3zM2 9h3v2H2V9zm0 4h3v2H2v-2zm17-4h3v2h-3V9zm0 4h3v2h-3v-2z" },
      { key: "sensors", label: "Live sensors", icon: "M2 11h4.4l2.2-5.8 4.2 12.4 3-8.2 1.7 1.6H22v2h-5.3l-.7-.7-3.2 8.9-4.2-12.4L7.8 13H2v-2z" },
    ],
  },
];

/** Settings, at the foot of the rail. */
export const SETTINGS_ITEM: NavItem = {
  key: "settings", label: "Settings",
  icon: "M10.6 2h2.8l.5 2.7 1.9.8 2.3-1.6 2 2-1.6 2.3.8 1.9 2.7.5v2.8l-2.7.5-.8 1.9 1.6 2.3-2 2-2.3-1.6-1.9.8-.5 2.7h-2.8l-.5-2.7-1.9-.8-2.3 1.6-2-2 1.6-2.3-.8-1.9L2 13.4v-2.8l2.7-.5.8-1.9-1.6-2.3 2-2 2.3 1.6 1.9-.8.5-2.7zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z",
};
