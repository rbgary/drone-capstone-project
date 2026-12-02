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
 * Redesign v3 (2026-12-02): four places, named for what the operator wants to
 * do. The pages under them are the same ones as before — Fly is Home and
 * Control, Missions is Auto's mission list and editor, Flights is Sessions and
 * Playback, Drone is Set up and the five live sensor windows. Settings sits at
 * the foot of the rail (Sidebar.tsx), not in this list.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "",
    items: [
      { key: "fly", label: "Fly", icon: "M5 2.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zm14 0a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM5 16.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zm14 0a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM9.5 9.5h5v5h-5v-5zM6.3 7.7l1.4-1.4 3 3-1.4 1.4-3-3zm7 7 1.4-1.4 3 3-1.4 1.4-3-3zm0-5.4 3-3 1.4 1.4-3 3-1.4-1.4zm-7 7 3-3 1.4 1.4-3 3-1.4-1.4z" },
      { key: "missions", label: "Missions", icon: "M6 15a3 3 0 110 6 3 3 0 010-6zm12-12a3 3 0 110 6 3 3 0 010-6zM11 5h4v2h-4a2 2 0 000 4h2a4 4 0 010 8H9v-2h4a2 2 0 000-4h-2a4 4 0 010-8z" },
      { key: "flights", label: "Flights", icon: "M4 5h16v2H4V5zm0 5h16v2H4v-2zm0 5h10v2H4v-2z" },
      { key: "drone", label: "Drone", icon: "M8 6h8a2 2 0 012 2v8a2 2 0 01-2 2H8a2 2 0 01-2-2V8a2 2 0 012-2zm1 3v6h6V9H9zM9 2h2v3H9V2zm4 0h2v3h-2V2zM9 19h2v3H9v-3zm4 0h2v3h-2v-3zM2 9h3v2H2V9zm0 4h3v2H2v-2zm17-4h3v2h-3V9zm0 4h3v2h-3v-2z" },
    ],
  },
];

/** Settings, at the foot of the rail. */
export const SETTINGS_ITEM: NavItem = {
  key: "settings", label: "Settings",
  icon: "M10.6 2h2.8l.5 2.7 1.9.8 2.3-1.6 2 2-1.6 2.3.8 1.9 2.7.5v2.8l-2.7.5-.8 1.9 1.6 2.3-2 2-2.3-1.6-1.9.8-.5 2.7h-2.8l-.5-2.7-1.9-.8-2.3 1.6-2-2 1.6-2.3-.8-1.9L2 13.4v-2.8l2.7-.5.8-1.9-1.6-2.3 2-2 2.3 1.6 1.9-.8.5-2.7zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z",
};
