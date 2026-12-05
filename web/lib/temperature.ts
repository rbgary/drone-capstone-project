// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The reader's temperature unit, conversions, and a
// finding's sentence said in that unit.

/**
 * Temperatures on the web, in the unit the READER chose.
 *
 * Every flight's temperatures are STORED in the unit the operator entered at
 * launch (flights.temp_unit, telemetry.temp_unit — CLAUDE.md, Conventions).
 * The pages convert for display only; nothing stored changes.
 *
 * THE CHOICE IS A COOKIE (TEMP_UNIT_COOKIE), not localStorage like the theme:
 * the pages are server components and draw the numbers on the server, so the
 * server must know the unit before the first paint. Read with getTempUnit()
 * (lib/temperature-server.ts), set by <TempUnitToggle> (components/ui/
 * temp-unit-toggle.tsx). Absent, °C — the drone's own unit.
 *
 * A FINDING'S SENTENCE is written by the agent in the flight's unit. From
 * pipeline version 5 it also carries sentence_template, with its two figures
 * as {peak} and {delta} (migration 20261205000026); findingSentence fills them
 * here. They are DIFFERENCES: × 9/5 or × 5/9, never ± 32. An older finding has
 * no template and is shown as written, with a note saying its unit.
 *
 * Pure: imported by server and client components alike.
 */

export type TempUnit = "C" | "F";

export const TEMP_UNIT_COOKIE = "dronedeck-temp-unit";

/** A year: a display preference, kept until changed. */
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365;

/** Save the reader's choice (in the browser). The page must be drawn again to
 *  show it — <TempUnitToggle> asks the server with router.refresh(). */
export function saveTempUnit(unit: TempUnit): void {
  document.cookie = `${TEMP_UNIT_COOKIE}=${unit}; path=/; max-age=${COOKIE_MAX_AGE_S}; samesite=lax`;
}

/** The cookie's value as a unit: anything but "F" is °C. */
export function parseTempUnit(value: string | null | undefined): TempUnit {
  return value === "F" ? "F" : "C";
}

/** A stored unit ("C", "F", or missing) as a unit. */
export const storedUnit = (unit: string | null | undefined): TempUnit => (unit === "F" ? "F" : "C");

export const tempSymbol = (unit: string | null | undefined) => (storedUnit(unit) === "F" ? "°F" : "°C");

/** An absolute temperature from one unit to another. */
export function convertTemp(value: number, from: string | null | undefined, to: TempUnit): number {
  if (storedUnit(from) === to) return value;
  return to === "C" ? ((value - 32) * 5) / 9 : (value * 9) / 5 + 32;
}

/** convertTemp for a value that may be missing. */
export function convertTempOrNull(value: number | null | undefined, from: string | null | undefined,
                                  to: TempUnit): number | null {
  return value == null || !Number.isFinite(value) ? null : convertTemp(value, from, to);
}

/** A temperature DIFFERENCE from one unit to another: no 32. */
export function convertDiff(value: number, from: string | null | undefined, to: TempUnit): number {
  if (storedUnit(from) === to) return value;
  return to === "C" ? (value * 5) / 9 : (value * 9) / 5;
}

/** "22.4 °F" — the value converted and written to `digits`. */
export function formatTemp(value: number | null | undefined, from: string | null | undefined,
                           to: TempUnit, digits = 1): string | null {
  const v = convertTempOrNull(value, from, to);
  return v == null ? null : `${v.toFixed(digits)} ${tempSymbol(to)}`;
}

// ── a finding's words ────────────────────────────────────────────────

export type FindingWords = {
  signal: string;
  unit: string;
  sentence: string;
  sentence_template?: string | null;
  peak?: number | null;
  delta?: number | null;
};

const isTempUnit = (unit: string) => unit === "C" || unit === "F";

/** The sentence with its temperatures in `to`, or as written when it cannot be. */
export function findingSentence(f: FindingWords, to: TempUnit): string {
  const template = f.sentence_template;
  if (!template || f.signal !== "temperature" || !isTempUnit(f.unit)
      || f.peak == null || f.delta == null) {
    return f.sentence;
  }
  const say = (v: number) => `${Math.abs(convertDiff(v, f.unit, to)).toFixed(1)} ${tempSymbol(to)}`;
  return template.replaceAll("{peak}", say(f.peak)).replaceAll("{delta}", say(f.delta));
}

/** "Figures in °C, as recorded" — only when the sentence could not be said in `to`. */
export function findingNote(f: FindingWords, to: TempUnit): string | null {
  if (f.signal !== "temperature" || !isTempUnit(f.unit) || storedUnit(f.unit) === to) return null;
  return findingSentence(f, to) === f.sentence ? `Figures in ${tempSymbol(f.unit)}, as recorded.` : null;
}

/**
 * A point's verdict reason, in `to`. A reason quotes a finding's sentence —
 * as it is ("anomaly") or after "Slight: " — so it is said the same way the
 * finding is. Any other reason is returned as it is.
 */
export function reasonIn(reason: string, findings: readonly FindingWords[], to: TempUnit): string {
  for (const f of findings) {
    if (reason === f.sentence) return findingSentence(f, to);
    if (reason === `Slight: ${f.sentence}`) return `Slight: ${findingSentence(f, to)}`;
  }
  return reason;
}

// ── rows of readings ─────────────────────────────────────────────────

/** The temperature columns of a telemetry row that are READINGS (± 32)… */
const TEMP_COLUMNS = ["raw_temp", "corrected_temp", "ambient_est"] as const;
/** …and those that are DIFFERENCES: the heat offset and the rate of change. */
const DIFF_COLUMNS = ["thermal_offset", "roc_per_s"] as const;

/**
 * Telemetry rows with their temperatures in `to`, for the tables and charts
 * that only draw what they are given. A row's own temp_unit wins over `from`
 * (it is what that row was stored in); temp_unit is then `to`.
 */
export function tempRowsIn<T extends object>(rows: readonly T[], from: string | null | undefined,
                                             to: TempUnit): T[] {
  return rows.map((row) => {
    const r = row as Record<string, unknown>;
    const own = typeof r.temp_unit === "string" ? r.temp_unit : from;
    if (storedUnit(own) === to) return row;
    const out: Record<string, unknown> = { ...r };
    for (const c of TEMP_COLUMNS) {
      if (typeof out[c] === "number") out[c] = convertTemp(out[c] as number, own, to);
    }
    for (const c of DIFF_COLUMNS) {
      if (typeof out[c] === "number") out[c] = convertDiff(out[c] as number, own, to);
    }
    if ("temp_unit" in out) out.temp_unit = to;
    return out as T;
  });
}
