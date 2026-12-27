// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A number typed is saved however the box is left, locked or not.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 11: rounded inputs and small buttons, shared by the editor, the room
// map, the arrows and the mission list.

/**
 * Number fields for the editor: metres and seconds, typed exactly.
 *
 * A field keeps its own text while it is being typed in and commits on blur or
 * Enter. Committing on every keystroke would clamp "-" or "0." out from under
 * the operator mid-number. On commit the value goes through the caller's
 * clamp — the room's map — and the field shows what was actually kept, so a
 * number that was too big visibly becomes the largest allowed.
 */

import { useEffect, useId, useRef, useState } from "react";
import { formatMetres } from "@/lib/format";

/** A field that shows its value but takes no edit — an object that is not the
 *  selected one (MissionEditor: only the selected object's numbers change).
 *  Read-only, not disabled: a disabled control swallows the click that would
 *  select its object, and drops out of the tab order. */
const LOCKED = "read-only:cursor-default read-only:border-dashed read-only:bg-transparent";

export function NumberField({
  label, value, onCommit, unit = "m", step = 0.05, min, max, hint, width = "w-24", readOnly = false,
}: {
  readOnly?: boolean;
  label: string;
  value: number;
  onCommit: (value: number) => void;
  unit?: "m" | "s";
  step?: number;
  min?: number;
  max?: number;
  /** Shown under the field — the limit it is held to, say. */
  hint?: string;
  width?: string;
}) {
  const id = useId();
  const [text, setText] = useState(value.toFixed(2));
  /** Said when the value kept is not the one typed — a box that quietly put
   *  5 back where 2 was typed read as "my edit was not saved" (2026-10-25). */
  const [kept, setKept] = useState<string | null>(null);
  // A drag on the canvas changes the value from outside: follow it.
  useEffect(() => setText(value.toFixed(2)), [value]);

  /**
   * TYPED IS KEPT (2026-12-05, the owner: "I've had to type and save a height
   * multiple times before it took effect"). This box saves when it loses
   * focus — and it used to save only if it was not read-only AT THAT MOMENT.
   * But a point's fields lock when the point is no longer selected, and a
   * press on another card, another point on the map or the empty floor
   * changes the selection on POINTER-DOWN, before the box loses focus. So
   * the box was already locked when it came to save: the number stayed in
   * the box, the mission kept the old one, and Save saved the old one.
   *
   * Now what was typed is saved however the box is left: on blur whatever
   * it has since become, and on unmount (a tab switched, the editor closed
   * while the box still had focus). `typed` is set only by a keystroke, and
   * a read-only box takes none.
   */
  const typed = useRef(false);
  const latest = useRef<() => void>(() => {});

  const commit = () => {
    typed.current = false;
    const parsed = Number.parseFloat(text);
    if (!Number.isFinite(parsed)) {
      setText(value.toFixed(2));
      setKept("Not a number — the value is unchanged");
      return;
    }
    const keptValue = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, parsed));
    onCommit(keptValue);
    setText(keptValue.toFixed(2));
    setKept(keptValue === parsed ? null : `Kept to ${limitWords(min, max, unit)}`);
  };
  latest.current = commit;
  // Gone with a number still typed in it: save it rather than lose it.
  useEffect(() => () => { if (typed.current) latest.current(); }, []);

  return (
    <label htmlFor={id} className="grid content-start gap-1 text-xs">
      <span className="eyebrow">{label}</span>
      <span className="flex items-center gap-1">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={text}
          readOnly={readOnly}
          onChange={(e) => { setText(e.target.value); typed.current = true; }}
          onBlur={() => { if (typed.current) commit(); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !readOnly) { e.preventDefault(); commit(); } }}
          className={`mono min-h-9 ${width} rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 text-sm ${LOCKED}`}
        />
        <span className="text-[var(--muted)]">{unit}</span>
      </span>
      {kept !== null
        ? <span role="status" className="text-[var(--foreground)]">
            <span aria-hidden="true" className="text-[var(--status-warning)]">▲ </span>{kept}
          </span>
        : hint !== undefined
        ? <span className="text-[var(--muted)]">{hint}</span>
        : unit === "m" && <span className="text-[var(--muted)]">{formatMetres(value)}</span>}
    </label>
  );
}

/** "2–300 s", "at least 0.05 m", "at most 1.20 m" — the limits a value was kept to. */
function limitWords(min: number | undefined, max: number | undefined, unit: "m" | "s"): string {
  const n = (v: number) => String(Number(v.toFixed(2)));
  if (min !== undefined && max !== undefined) return `${n(min)}–${n(max)} ${unit}`;
  if (min !== undefined) return `at least ${n(min)} ${unit}`;
  return `at most ${n(max ?? 0)} ${unit}`;
}

export function TextField({ label, value, onChange, placeholder, width = "w-full", readOnly = false }: {
  readOnly?: boolean;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  width?: string;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="grid content-start gap-1 text-xs">
      <span className="eyebrow">{label}</span>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(e) => { if (!readOnly) onChange(e.target.value); }}
        className={`min-h-9 ${width} rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 text-sm ${LOCKED}`}
      />
    </label>
  );
}

/** A small secondary action inside a panel: 36 px, less than the shared Button's 44. */
export function SmallButton({ children, onClick, disabled, pressed, title, tone = "normal" }: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  title?: string;
  tone?: "normal" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={pressed}
      className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
        pressed
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
          : tone === "danger"
            // The border carries the warning; the text stays --foreground, whose
            // contrast is measured, rather than a status colour that is not.
            ? "border-[var(--status-critical)] text-[var(--foreground)]"
            : "border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-2)]"
      }`}
    >
      {children}
    </button>
  );
}
