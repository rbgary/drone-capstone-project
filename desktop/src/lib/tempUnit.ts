// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). One temperature unit for the window: what the room
// temperature is entered in, and what every temperature on screen is shown in — findings too.

/**
 * The temperature unit, °C or °F.
 *
 * ONE SETTING, set in Settings and from any °C/°F toggle (the room temperature
 * field, a temperature chart). It decides two things:
 *
 *   - the unit the room temperature is entered in. That is also the unit the
 *     agent STORES the flight's temperatures in (CLAUDE.md, Conventions), so
 *     the app sends "<number>F" or "<number>C" and never a bare number;
 *   - the unit every temperature is SHOWN in: the drone's raw sensor (always
 *     °C from the firmware) and a recorded flight (in its own temp_unit) are
 *     converted here, for display only. Nothing stored changes.
 *
 * Remembered on this machine (localStorage): a per-viewer convenience, so
 * every read and write is guarded, and °C — the firmware's unit — is the
 * fallback.
 */

import { useSyncExternalStore } from "react";

export type TempUnit = "C" | "F";

const STORE_KEY = "dronedeck.tempUnit";
const listeners = new Set<() => void>();
let memory: TempUnit | null = null;

export function readTempUnit(): TempUnit {
  if (memory) return memory;
  try {
    return localStorage.getItem(STORE_KEY) === "F" ? "F" : "C";
  } catch {
    return "C";
  }
}

export function setTempUnit(unit: TempUnit): void {
  memory = unit;
  try { localStorage.setItem(STORE_KEY, unit); } catch { /* private window: this window only */ }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** The unit, and every component using it re-renders when it changes. */
export function useTempUnit(): [TempUnit, (unit: TempUnit) => void] {
  return [useSyncExternalStore(subscribe, readTempUnit), setTempUnit];
}

export const tempSymbol = (unit: TempUnit) => (unit === "F" ? "°F" : "°C");

/** A recorded flight's temp_unit ("F", "C" or missing) as a unit. */
export const recordedUnit = (unit: string | null | undefined): TempUnit => (unit === "F" ? "F" : "C");

/** An absolute temperature from one unit to another. */
export function convertTemp(value: number | null | undefined, from: TempUnit, to: TempUnit): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (from === to) return value;
  return to === "F" ? value * 9 / 5 + 32 : (value - 32) * 5 / 9;
}

/** A temperature DIFFERENCE (a span, a chart's minimum range): no 32 added. */
export const convertSpan = (span: number, to: TempUnit) => (to === "F" ? span * 9 / 5 : span);

// ── the room temperature, as entered ─────────────────────────────────

/** The agent's range (telemetry/row.py AMBIENT_MIN_C..MAX_C), in each unit. */
const ROOM_RANGE: Record<TempUnit, [number, number]> = { C: [-50, 60], F: [-58, 140] };
const NUMBER = /^[+-]?\d+(?:\.\d+)?$/;

/** A room temperature as sent to the agent: "<number><C|F>". */
export type Ambient = { number: string; unit: TempUnit };

export function splitAmbient(ambient: string): Ambient {
  const m = /^\s*(.*?)\s*°?\s*([CF])\s*$/i.exec(ambient);
  return m ? { number: m[1], unit: m[2].toUpperCase() as TempUnit } : { number: ambient.trim(), unit: readTempUnit() };
}

export const joinAmbient = ({ number, unit }: Ambient) => `${number.trim()}${unit}`;

/** Where a new Fly page starts: a usual room, in the chosen unit. */
export const defaultAmbient = (unit: TempUnit = readTempUnit()) => joinAmbient({ number: unit === "F" ? "72" : "22", unit });

/**
 * Why this room temperature cannot be sent, in the agent's own words
 * (telemetry/row.py parse_ambient) — said under the field and as the start
 * button's reason, so nothing is refused only after the press.
 */
export function ambientProblem(ambient: string): string | null {
  const { number, unit } = splitAmbient(ambient);
  if (!number) return "Enter the room temperature, for example 72°F or 22°C.";
  if (!NUMBER.test(number)) return `"${number}" is not a room temperature. Enter a number, for example ${unit === "F" ? "72" : "22"}.`;
  const [lo, hi] = ROOM_RANGE[unit];
  const value = Number(number);
  if (value < lo || value > hi) {
    return `${number}${tempSymbol(unit)} is outside the range DroneDeck accepts for a room: -58 to 140 °F (-50 to 60 °C). Check the number and the unit.`;
  }
  return null;
}

/** The same room temperature in the other unit, to one decimal ("72" ↔ "22.2"). */
export function convertAmbient(ambient: string, to: TempUnit): string {
  const { number, unit } = splitAmbient(ambient);
  if (unit === to) return joinAmbient({ number, unit });
  if (!NUMBER.test(number)) return joinAmbient({ number, unit: to });
  const converted = convertTemp(Number(number), unit, to)!;
  return joinAmbient({ number: String(Math.round(converted * 10) / 10), unit: to });
}

// ── a finding's words (pipeline v5) ──────────────────────────────────

export type FindingWords = {
  signal: string; sentence: string; unit?: string;
  sentence_template?: string; peak?: number; delta?: number;
};

/** A temperature DIFFERENCE from one unit to another: × 9/5 or × 5/9, no 32. */
export function convertDiff(value: number, from: TempUnit, to: TempUnit): number {
  if (from === to) return value;
  return to === "F" ? value * 9 / 5 : value * 5 / 9;
}

/**
 * A finding's sentence in `to`. The agent writes it in the flight's unit, and
 * from pipeline v5 also as sentence_template with its two figures left as
 * {peak} and {delta} (pipeline/contracts.py Finding) — filled here, converted
 * as differences. An older finding is said as written.
 */
export function findingSentence(f: FindingWords, to: TempUnit): string {
  if (!f.sentence_template || f.signal !== "temperature" || (f.unit !== "C" && f.unit !== "F")
      || f.peak == null || f.delta == null) {
    return f.sentence;
  }
  const from = f.unit;
  const say = (v: number) => `${Math.abs(convertDiff(v, from, to)).toFixed(1)} ${tempSymbol(to)}`;
  // split/join: this build's target has no String.replaceAll.
  return f.sentence_template.split("{peak}").join(say(f.peak)).split("{delta}").join(say(f.delta));
}

/** "Figures in °C, as recorded" — only when the sentence could not be said in `to`. */
export function findingNote(f: FindingWords, to: TempUnit): string | null {
  if (f.signal !== "temperature" || (f.unit !== "C" && f.unit !== "F") || f.unit === to) return null;
  return findingSentence(f, to) === f.sentence ? `Figures in ${tempSymbol(f.unit)}, as recorded.` : null;
}

/** A point's reason, which quotes a finding's sentence (as is, or after
 *  "Slight: "), said the way that finding is. Any other reason as it is. */
export function reasonIn(reason: string, findings: readonly FindingWords[], to: TempUnit): string {
  for (const f of findings) {
    if (reason === f.sentence) return findingSentence(f, to);
    if (reason === `Slight: ${f.sentence}`) return `Slight: ${findingSentence(f, to)}`;
  }
  return reason;
}
