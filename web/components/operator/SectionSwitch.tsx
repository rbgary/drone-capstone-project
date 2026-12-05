// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The grey switch at the top of a tab's pages, as the
// desktop app's Segmented switch (Flights: Sessions · All flights).

import Link from "next/link";
import { COMPARE, FLIGHTS, LIVE, MANUAL, PLAN, SESSIONS, ZONES } from "@/lib/routes";

/**
 * One sidebar tab holds several web pages (nav-items.ts); this switches
 * between them, in the look of the desktop's Segmented (components/desk/ui.tsx).
 * Links, not buttons: each view keeps its own address, so a bookmark or a
 * shared link still opens the right one.
 */
const SECTIONS = {
  fly: { label: "Fly", views: [{ href: LIVE, label: "Live" }, { href: MANUAL, label: "Manual" }] },
  missions: { label: "Missions", views: [{ href: PLAN, label: "Plan" }, { href: ZONES, label: "Zones" }] },
  flights: {
    label: "Flights",
    views: [{ href: FLIGHTS, label: "All flights" }, { href: SESSIONS, label: "Sessions" }, { href: COMPARE, label: "Compare" }],
  },
} as const;

export function SectionSwitch({ section, current }: { section: keyof typeof SECTIONS; current: string }) {
  const { label, views } = SECTIONS[section];
  return (
    <nav aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-lg bg-[var(--surface-2)] p-0.5">
      {views.map((view) => (
        <Link
          key={view.href}
          href={view.href}
          aria-current={view.href === current ? "page" : undefined}
          className={`inline-flex min-h-9 items-center rounded-md px-3.5 text-sm font-medium ${
            view.href === current
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}
