// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The °C/°F toggle, and the room temperature as a number
// and that toggle instead of free text.

/**
 * TempUnitToggle   °C | °F, bound to the window's one unit (lib/tempUnit.ts).
 *                  On the room temperature, on temperature charts, in Settings:
 *                  flipping any of them flips them all.
 * RoomTempField    a number and the toggle. Until 2026-12-05 this was free text
 *                  ("74F or 22C") where a missing letter silently meant °C. The
 *                  unit can no longer be left out, and a value the agent would
 *                  refuse is said under the field before anything is pressed.
 */

import { useEffect, useId } from "react";
import {
  ambientProblem, convertAmbient, joinAmbient, splitAmbient, useTempUnit, type TempUnit,
} from "@/lib/tempUnit";

export function TempUnitToggle({ label = "Temperature unit", onChange }: {
  label?: string;
  /** Called with the new unit after the window's unit is set. */
  onChange?: (unit: TempUnit) => void;
}) {
  const [unit, setUnit] = useTempUnit();
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-lg bg-[var(--surface-2)] p-0.5">
      {(["C", "F"] as const).map((u) => (
        <button
          key={u}
          type="button"
          aria-pressed={unit === u}
          onClick={() => { setUnit(u); onChange?.(u); }}
          className={`min-h-7 rounded-md px-2.5 text-xs font-semibold ${
            unit === u
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          °{u}
        </button>
      ))}
    </div>
  );
}

export function RoomTempField({ ambient, setAmbient, label = "Room temp" }: {
  /** As sent to the agent: "<number>F" or "<number>C". */
  ambient: string;
  setAmbient: (value: string) => void;
  label?: string;
}) {
  const [unit] = useTempUnit();
  const { number } = splitAmbient(ambient);
  // The window's unit changed elsewhere (Settings, a chart): follow it, with
  // the number converted, so the field never says one unit and sends another.
  useEffect(() => {
    if (splitAmbient(ambient).unit !== unit) setAmbient(convertAmbient(ambient, unit));
  }, [unit, ambient, setAmbient]);
  const problem = ambientProblem(ambient);
  const id = useId();
  return (
    <div className="grid gap-1 text-xs">
      <label htmlFor={id} className="eyebrow">{label}</label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          // Text, not type="number": a number input accepts "1e1" and hides
          // what was typed when it is not a number.
          inputMode="decimal"
          value={number}
          onChange={(e) => setAmbient(joinAmbient({ number: e.target.value, unit }))}
          aria-invalid={problem !== null}
          aria-describedby={problem ? `${id}-problem` : undefined}
          className="mono min-h-10 w-full min-w-0 border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-sm"
        />
        <TempUnitToggle label="Room temperature unit"
                        onChange={(to) => setAmbient(convertAmbient(ambient, to))} />
      </div>
      {problem && <span id={`${id}-problem`} role="alert" className="text-[var(--status-critical)]">{problem}</span>}
    </div>
  );
}
