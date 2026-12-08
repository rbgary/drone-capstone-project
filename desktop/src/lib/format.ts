// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 12: flightOutcomeLabel — how a flight ended, in plain words, for
// the Flights lists and the flight page.

/**
 * Formatting shared by the history views.
 *
 * Times are stored as UTC ISO strings and always shown in this computer's own
 * time zone — the operator reads "14:02", not "18:02Z".
 */

const dateTime = new Intl.DateTimeFormat(undefined, {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const timeOnly = new Intl.DateTimeFormat(undefined, {
  hour: "numeric", minute: "2-digit", second: "2-digit",
});

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : timeOnly.format(date);
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "In progress";
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function formatNumber(value: number | null | undefined, digits = 2, unit = ""): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${value.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
}

/** An end reason in the words an operator would use. */
export function endReasonLabel(reason: string | null | undefined): string {
  switch (reason) {
    case null:
    case undefined:
      return "Still running";
    case "operator":
      return "Ended by the operator";
    case "battery_low":
      return "Battery ran low";
    case "signed out":
      return "Signed out";
    case "agent shutting down":
      return "App closed";
    default:
      return reason.replace(/_/g, " ");
  }
}

/**
 * A wall-clock stamp for the console, from an epoch in milliseconds.
 *
 * Zero-padded and fixed width, unlike Intl's "9:04:01" — a console gutter whose
 * width changes at 10:00 is a column that stops lining up.
 */
export function formatClock(epochMs: number): string {
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function initialOf(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name || email || "?").trim();
  return source.charAt(0).toUpperCase() || "?";
}

const FEET_PER_METRE = 3.28084;

/**
 * A length in metres, with feet beside it for the label only.
 *
 * Metres everywhere inside (CLAUDE.md, "Units"); feet appear only here, at the
 * boundary, because the operator may think in them. Nothing is ever stored in
 * feet or converted back from this string.
 */
export function formatMetres(metres: number | null | undefined, digits = 2): string {
  if (metres === null || metres === undefined || !Number.isFinite(metres)) return "—";
  return `${metres.toFixed(digits)} m (${(metres * FEET_PER_METRE).toFixed(1)} ft)`;
}

/** Why a flight was aborted, as the agent records it (safety/flight_guard.py
 *  Reason, plus emergency_stop and an older lighthouse reason). */
const ABORTED_BECAUSE: Record<string, string> = {
  tumbled: "the drone tumbled",
  thrust_ceiling: "the motors hit their limit",
  position_lost: "the drone lost its position",
  reception_lost: "base station signal was lost",
  lighthouse_lost_in_flight: "base station signal was lost",
  lighthouse_lost: "base station signal was lost",           // older records
  battery_low: "the battery ran low",
  drift: "it drifted too far",
  height_error: "it could not hold its height",
  outside_fence: "it left the flying area",
  telemetry_stale: "the drone stopped reporting",
  motors_not_spinning: "the motors were not turning",
  emergency_stop: "emergency stop",
};

const ENDED_AS: Record<string, string> = {
  completed: "Completed",
  done: "Completed",
  landed: "Landed",
  ended_with_session: "Ended with the session",
  aborted: "Aborted",
  interrupted: "Taken over with the keys",
  failed: "Failed",
  // The hover test's own outcomes (flight/programs.py Outcome).
  landed_by_operator: "Landed by the operator",
  landed_by_guard: "Landed by the safety guard",
  stopped: "Stopped",
};

/**
 * How a flight ended, in words (redesign v3 page 12) — never the agent's raw
 * "done" or "lighthouse_lost_in_flight". Unknown values still read as words,
 * underscores gone, first letter capital.
 */
export function flightOutcomeLabel(outcome: string | null | undefined, abortReason: string | null | undefined): string {
  const words = (s: string) => s.replace(/_/g, " ").trim();
  if (abortReason) return `Aborted: ${ABORTED_BECAUSE[abortReason] ?? words(abortReason)}`;
  const key = outcome ?? "completed";
  const said = ENDED_AS[key] ?? words(key);
  return said.charAt(0).toUpperCase() + said.slice(1);
}
