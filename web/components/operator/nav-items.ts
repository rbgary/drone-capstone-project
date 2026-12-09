// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Comment only: notes that Website → Projects edits retired pages.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The tabs grouped as the desktop app's: Fly, Missions, Flights, with Settings at the foot.

import {
  ADMIN_PAGES, ADMIN_PROJECTS, ADMIN_TEAM,
  COMPARE, FLIGHTS, LIVE, MANUAL, OPERATOR_HOME, PROCESSED, SESSIONS, SETTINGS,
} from "@/lib/routes";

/**
 * The operator view's navigation, in two groups. Icons are 24×24 path data,
 * the shape ../doctor-portfolio's AdminSidebar uses.
 */
export type OperatorNavItem = {
  href: string;
  label: string;
  icon: string;
  /** Pages this tab also holds (its switch's other views): they light it too. */
  also?: string[];
  /** The desktop's icons are drawn even-odd (desktop/src/components/Sidebar.tsx). */
  evenOdd?: boolean;
  /** Drawn at the foot of the sidebar, as the desktop app keeps Settings. */
  foot?: boolean;
};
export type OperatorNavGroup = { label: string; operatorOnly?: boolean; items: OperatorNavItem[] };

/**
 * The tabs, grouped as the desktop app's are (2026-12-05: "almost the same as
 * the desktop app"). Fly and Flights are the desktop's names and icons (Missions was removed
 * 2026-12-05: missions are planned and flown in the desktop app, and nothing
 * flies a mission queued here); each holds several web pages, switched at the top of the page
 * (SectionSwitch.tsx). Every page keeps its own address.
 */
export const OPERATOR_GROUPS: OperatorNavGroup[] = [
  {
    label: "Flight data",
    items: [
      { href: OPERATOR_HOME, label: "Dashboard", icon: "M4 5a1 1 0 011-1h5v7H4V5zm0 8h6v7H5a1 1 0 01-1-1v-6zm8-9h4a1 1 0 011 1v4h-5V4zm0 7h5v8a1 1 0 01-1 1h-4v-9z" },
      { href: LIVE, label: "Fly", icon: "M5 1.7999999999999998a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M19 1.7999999999999998a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M5 15.8a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M19 15.8a3.2 3.2 0 110 6.4 3.2 3.2 0 010-6.4zm0 1.2a2 2 0 100 4 2 2 0 000-4z M10 10h4v4h-4z M7.2 6.4l3.4 3.4-.8.8-3.4-3.4z M16.8 6.4l.8.8-3.4 3.4-.8-.8z M7.2 17.6l3.4-3.4.8.8-3.4 3.4z M16.8 17.6l-3.4-3.4.8-.8 3.4 3.4z", also: [MANUAL], evenOdd: true },
      { href: FLIGHTS, label: "Flights", icon: "M4 5h16v2H4V5zm0 5h16v2H4v-2zm0 5h10v2H4v-2z", also: [SESSIONS, COMPARE], evenOdd: true },
      { href: PROCESSED, label: "Results", icon: "M3 4h18l-7 8.5V18l-4 2v-7.5L3 4z" },
      { href: SETTINGS, label: "Settings", icon: "M10.6 2h2.8l.5 2.7 1.9.8 2.3-1.6 2 2-1.6 2.3.8 1.9 2.7.5v2.8l-2.7.5-.8 1.9 1.6 2.3-2 2-2.3-1.6-1.9.8-.5 2.7h-2.8l-.5-2.7-1.9-.8-2.3 1.6-2-2 1.6-2.3-.8-1.9L2 13.4v-2.8l2.7-.5.8-1.9-1.6-2.3 2-2 2.3 1.6 1.9-.8.5-2.7zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z", evenOdd: true, foot: true },
    ],
  },
  {
    label: "Website",
    operatorOnly: true,
    items: [
      { href: ADMIN_PAGES, label: "Pages", icon: "M6 2h9l5 5v15H6a2 2 0 01-2-2V4a2 2 0 012-2zm8 1.5V8h4.5L14 3.5zM8 12v2h8v-2H8zm0 4v2h6v-2H8z" },
      // Edits the project write-ups, which are no longer public since 2026-12-09
      // (/projects/<slug> redirects home in next.config.ts). With more time to test,
      // remove this item together with app/admin/projects and the public pages.
      { href: ADMIN_PROJECTS, label: "Projects", icon: "M4 6a2 2 0 012-2h4l2 2h6a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" },
      { href: ADMIN_TEAM, label: "Team", icon: "M9 11a4 4 0 100-8 4 4 0 000 8zm8 0a3 3 0 100-6 3 3 0 000 6zM1 20c0-3.3 3.6-6 8-6s8 2.7 8 6v1H1v-1zm17 1v-1c0-1.9-.8-3.6-2.1-4.9 3.5.3 6.1 2.3 6.1 4.9v1h-4z" },
    ],
  },
];

/** The most specific item matching the path, so /app never claims /app/live. */
export function activeHref(pathname: string, groups: OperatorNavGroup[]): string | undefined {
  return groups
    .flatMap((g) => g.items)
    // The dashboard (/app) is its own page only: a page with no item of its
    // own (/app/notifications) must not claim to be the dashboard.
    .flatMap((i) => [i.href, ...(i.also ?? [])].map((path) => ({ tab: i.href, path })))
    .filter(({ path }) => pathname === path
      || (path !== OPERATOR_HOME && pathname.startsWith(path + "/")))
    .sort((a, b) => b.path.length - a.path.length)[0]?.tab;
}
