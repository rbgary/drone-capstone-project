// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A Web dashboard ↗ entry at the foot, beside Settings.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 2: the status card counts the failed checks.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: the new places, a softer mode switch, a drone
// status card at the foot, and Settings in place of the dashboard link and dark mode.

/**
 * The window's left rail.
 *
 * Copy-adapted from `web/components/operator/OperatorSidebar.tsx`: brand at the
 * top, the pages in groups, then the way out and the account at the foot. The
 * two products navigate the same way on purpose.
 *
 * THREE STATES, which is the part the web app does not have:
 *
 *   locked expanded    full width, holds the layout open
 *   locked collapsed   icons only, and the layout keeps the narrow width
 *   hover              collapsed in the LAYOUT, expanded OVER the page
 *
 * The hover state expands as an overlay rather than by widening, so crossing
 * the rail with the pointer never reflows the Control page's two columns. The
 * layout footprint is always the locked width; only the painted aside grows.
 *
 * HOVER IS SUPPRESSED WHILE FLYING. Expanded, the rail covers the left console
 * — the command log and the vitals tail — which is exactly what an operator is
 * watching while the drone is in the air. A rail that opens itself over live
 * telemetry is a hazard, so while a flight is running only the locked states
 * apply and the pin still works.
 *
 * What the desktop forces to change from the web original:
 *
 * - **Square.** Every radius is 0 here (see --radius-* in styles.css).
 * - **The Auto/Manual toggle lives here**, under the brand. It is a mode, not
 *   an action, so it belongs with navigation.
 * - **Flight actions do NOT live here.** Land and Emergency stop are in
 *   FlightStrip, because a nav rail scrolls and an abort control must not.
 * - Buttons, not links: this app has no router.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Mode, Session } from "@/lib/agent";
import { modeName, sessionOpen } from "@/lib/sessionMode";
import { StatusDot, TONE_COLOR, TONE_ICON, type Tone } from "@/components/ui";
import type { Page } from "@/App";
import { NAV_GROUPS, SETTINGS_ITEM, type NavItem } from "@/components/nav-items";
import { ProfileMenu } from "@/components/ProfileMenu";
import { Wordmark } from "@/components/Wordmark";
import { openDashboard } from "@/lib/web";

type Locked = "expanded" | "collapsed";

const STORE_KEY = "dronedeck.sidebar";

/**
 * The pinned state, remembered per machine.
 *
 * localStorage is the right home for this and the wrong home for anything else:
 * it is a per-viewer convenience, it never leaves this browser profile, and a
 * private window or cleared site data can make it throw or come back empty.
 * Every read and write is guarded and the default is a usable state.
 */
/**
 * A narrow window folds the rail to icons by itself (below 960 px: at the
 * window's 720 px minimum the expanded rail took a third of the width). The
 * saved choice is kept and comes back when the window widens; while narrow,
 * the pin opens and closes the rail for now only, and hover still expands it
 * over the page as usual.
 */
const NARROW = "(max-width: 959px)";
const subscribeNarrow = (onChange: () => void) => {
  const media = window.matchMedia(NARROW);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const isNarrow = () => window.matchMedia(NARROW).matches;

function loadLocked(): Locked {
  try {
    return localStorage.getItem(STORE_KEY) === "collapsed" ? "collapsed" : "expanded";
  } catch {
    return "expanded";
  }
}

export function Sidebar({
  page, onNavigate, session, starting, flying, mode: shown, onSetMode, onSignOut, badges = {}, battery = null,
}: {
  /** The drone's battery, for the status card at the foot: live, else the agent's last reading. */
  battery?: number | null;
  /** A status dot beside an item — Drone Wi-Fi's join state, for one. */
  badges?: Partial<Record<Page, { tone: Tone; label: string }>>;
  page: Page;
  onNavigate: (page: Page) => void;
  session: Session | null;
  starting: boolean;
  /** While true the rail will not open itself — see the note above. */
  flying: boolean;
  /** The mode whose page is shown (lib/sessionMode.ts shownMode) — the open
   *  session's own, unless the operator is looking at the other one. */
  mode: Mode;
  onSetMode: (mode: Mode) => void;
  onSignOut: () => void;
}) {
  const [saved, setSaved] = useState<Locked>(loadLocked);
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow);
  const [narrowOpen, setNarrowOpen] = useState(false);
  // What the rail does now: the saved choice, or folded while the window is narrow.
  const locked: Locked = narrow ? (narrowOpen ? "expanded" : "collapsed") : saved;
  const setLocked = (next: Locked) => (narrow ? setNarrowOpen(next === "expanded") : setSaved(next));
  const [hovered, setHovered] = useState(false);
  const leaveTimer = useRef<number | null>(null);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, saved); } catch { /* private window */ }
  }, [saved]);

  // A flight starting while the rail is hovered open must close it, or it sits
  // over the console for as long as the pointer happens to rest there.
  useEffect(() => {
    if (flying) setHovered(false);
  }, [flying]);

  const expanded = locked === "expanded" || (hovered && !flying);

  // A small grace on leave: crossing a 3.25rem rail diagonally otherwise
  // flickers it shut between two nav rows.
  const onLeave = useCallback(() => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHovered(false), 120);
  }, []);
  const onEnter = useCallback(() => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    setHovered(true);
  }, []);
  useEffect(() => () => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
  }, []);

  const modeLocked = starting || session?.state === "busy";
  // With a session open the switch only changes the page you look at; the
  // session keeps its mode until it ends (lib/sessionMode.ts).
  const open = sessionOpen(session);

  return (
    // The LAYOUT box: always the locked width, so expanding never reflows.
    <div
      className="relative shrink-0"
      style={{ width: locked === "expanded" ? "var(--sidebar-w)" : "var(--sidebar-w-collapsed)" }}
      onMouseEnter={locked === "collapsed" ? onEnter : undefined}
      onMouseLeave={locked === "collapsed" ? onLeave : undefined}
    >
      <aside
        // The PAINTED box: absolute, so at collapsed width the expanded rail
        // floats above the page instead of pushing it.
        className={`absolute inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border)] bg-[var(--surface)] ${
          locked === "collapsed" && expanded ? "shadow-2xl" : ""
        }`}
        style={{
          width: expanded ? "var(--sidebar-w)" : "var(--sidebar-w-collapsed)",
          transition: "width 120ms ease",
        }}
      >
        {/* Brand + the pin. The wordmark's face lives here and nowhere else. */}
        <div className="flex items-center gap-2 px-2 py-3">
          <button
            type="button"
            onClick={() => onNavigate("fly")}
            aria-label="DroneDeck — go to Fly"
            className="flex min-w-0 items-center"
          >
            <Wordmark showName={expanded} />
          </button>
          {expanded && (
            <button
              type="button"
              onClick={() => setLocked(locked === "expanded" ? "collapsed" : "expanded")}
              aria-pressed={locked === "expanded"}
              title={locked === "expanded" ? "Collapse the sidebar" : "Keep the sidebar open"}
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                {locked === "expanded"
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
                  : <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />}
              </svg>
            </button>
          )}
        </div>

        <div className={expanded ? "px-3 pb-3" : "px-2 pb-3"}>
          <div
            role="group"
            aria-label="Flight mode"
            className={`flex gap-0.5 rounded-lg bg-[var(--surface-2)] p-0.5 ${expanded ? "" : "flex-col"}`}
          >
            {(["auto", "manual"] as Mode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={shown === mode}
                disabled={modeLocked}
                title={
                  modeLocked ? "Finish the current flight first"
                    : open && session && session.mode !== mode
                      ? `Look at ${modeName(mode)} — the open session stays ${modeName(session.mode)}`
                      : expanded ? undefined : `${mode} mode`
                }
                onClick={() => onSetMode(mode)}
                className={`min-h-8 flex-1 rounded-md text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  shown === mode
                    ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {expanded ? modeName(mode) : mode.charAt(0).toUpperCase()}
              </button>
            ))}
          </div>
          {expanded && open && session && (
            <p className="pt-1.5 text-xs text-[var(--muted)]">{modeName(session.mode)} session open</p>
          )}
        </div>

        <nav aria-label="Pages" className="console-scroll flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-2 pb-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {group.label && expanded && <p className="eyebrow px-2 pb-1.5">{group.label}</p>}
              <ul className="grid gap-0.5">
                {group.items.map((item) => (
                  <li key={item.key}>
                    <NavButton item={item} current={page === item.key} expanded={expanded}
                               badge={badges[item.key]} onNavigate={onNavigate} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="grid gap-1 border-t border-[var(--border)] p-2">
          {/* What the drone is doing, in one line — the same words wherever
              you are. "Open the dashboard" and dark mode moved to Settings. */}
          <DroneCard session={session} battery={battery} expanded={expanded} />
          {/* The web dashboard (2026-12-05: moved here from Settings — it is a
              place to go, not a preference). It opens the browser, so it is
              marked ↗ and sits apart from the pages above. */}
          <DashboardButton expanded={expanded} />
          <NavButton item={SETTINGS_ITEM} current={page === "settings"} expanded={expanded} onNavigate={onNavigate} />
          <ProfileMenu
            session={session}
            placement="up"
            wide={expanded}
            onSignIn={() => onNavigate("fly")}
            onSignOut={onSignOut}
          />
          {/* Collapsed, the pin has nowhere in the header to live. */}
          {!expanded && (
            <button
              type="button"
              onClick={() => setLocked("expanded")}
              title="Keep the sidebar open"
              aria-label="Keep the sidebar open"
              className="mt-1 flex h-8 w-full items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function NavButton({ item, current, expanded, badge, onNavigate }: {
  item: NavItem;
  current: boolean;
  expanded: boolean;
  badge?: { tone: Tone; label: string };
  onNavigate: (page: Page) => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      onClick={() => onNavigate(item.key)}
      // Collapsed, the label is the accessible name and the native tooltip —
      // an icon alone names nothing.
      title={expanded ? undefined : item.label}
      aria-label={badge ? `${item.label}: ${badge.label}` : item.label}
      className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium transition-colors ${
        current
          ? "bg-[var(--surface-2)] text-[var(--foreground)]"
          : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
        <path d={item.icon} fillRule="evenodd" clipRule="evenodd" />
      </svg>
      {expanded && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {badge && (
        <span
          aria-hidden="true"
          title={badge.label}
          className={`shrink-0 text-[10px] leading-none ${expanded ? "" : "-ml-2.5 -mt-3"}`}
          style={{ color: TONE_COLOR[badge.tone] }}
        >
          {TONE_ICON[badge.tone]}
        </span>
      )}
    </button>
  );
}

/** One line on the drone, from the session the agent publishes — never a threshold of our own. */
export function droneStatus(session: Session | null, battery: number | null): { tone: Tone; title: string; detail: string } {
  const volts = battery != null ? `${battery.toFixed(2)} V` : null;
  if (!session || session.state === "signed_out") return { tone: "idle", title: "Signed out", detail: "Sign in on Fly" };
  if (session.state === "checks_failed") {
    // How many, from the agent's own list (redesign v3 page 2) — never a count of our own.
    const failed = session.checks.filter((check) => check.status === "failed").length;
    return { tone: "critical", title: "Not ready",
             detail: failed ? `${failed} check${failed === 1 ? "" : "s"} failed` : "Checks failed" };
  }
  if (session.state === "ready" || session.state === "busy") {
    return { tone: "good", title: session.activity ? "Flying" : "Drone ready", detail: volts ?? "In session" };
  }
  if (session.state === "starting" || session.state === "awaiting_confirmation") {
    return { tone: "warning", title: "Checking", detail: volts ?? "Running the checks" };
  }
  if (session.radio?.state === "connected") return { tone: "good", title: "Drone connected", detail: volts ?? "Standby" };
  return { tone: "idle", title: "No drone", detail: session.radio?.message ?? "Plug in the radio" };
}

function DroneCard({ session, battery, expanded }: { session: Session | null; battery: number | null; expanded: boolean }) {
  const s = droneStatus(session, battery);
  if (!expanded) {
    return (
      <p className="flex min-h-9 items-center justify-center" title={`${s.title} · ${s.detail}`}>
        <StatusDot tone={s.tone}><span className="sr-only">{s.title}</span></StatusDot>
      </p>
    );
  }
  return (
    // min-w-0 + overflow-hidden: the agent's reason can be a long sentence
    // ("No Crazyradio found. Plug the dongle in…"); it is cut to one line here
    // and said in full on hover and on Fly, never spilled over the page.
    <div className="min-w-0 overflow-hidden rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm" role="status"
         title={`${s.title} · ${s.detail}`}>
      <p className="truncate font-semibold"><StatusDot tone={s.tone}>{s.title}</StatusDot></p>
      <p className="truncate pl-5 text-xs text-[var(--muted)]">{s.detail}</p>
    </div>
  );
}

/** A globe: the web, where every laptop's flights are. */
const GLOBE = "M12 2a10 10 0 110 20 10 10 0 010-20zm-1.9 2.2A8 8 0 004.06 11h3.97c.13-2.5.83-4.85 2.07-6.8zm3.8 0c1.24 1.95 1.94 4.3 2.07 6.8h3.97a8 8 0 00-6.04-6.8zM14 11c-.15-2.33-.88-4.5-2-6.2-1.12 1.7-1.85 3.87-2 6.2h4zm-4 2c.15 2.33.88 4.5 2 6.2 1.12-1.7 1.85-3.87 2-6.2h-4zm-5.94 0a8 8 0 006.04 6.8c-1.24-1.95-1.94-4.3-2.07-6.8H4.06zm11.87 0c-.13 2.5-.83 4.85-2.07 6.8a8 8 0 006.04-6.8h-3.97z";

/**
 * The web dashboard, in the operator's browser: every laptop's flights, the
 * results to compare and share, notifications, the live view away from here.
 * Shaped like the other rows at the foot, with ↗ because it leaves the app.
 */
function DashboardButton({ expanded }: { expanded: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void openDashboard("/app")}
      title={expanded ? "Opens in your browser: every laptop's flights and results" : "Web dashboard — opens in your browser"}
      aria-label="Web dashboard, opens in your browser"
      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
        <path d={GLOBE} fillRule="evenodd" clipRule="evenodd" />
      </svg>
      {expanded && <span className="min-w-0 flex-1 truncate">Web dashboard <span aria-hidden="true">↗</span></span>}
    </button>
  );
}
