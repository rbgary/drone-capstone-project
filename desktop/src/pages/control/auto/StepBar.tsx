// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
// from design-rationale notes (dates and reasons kept); no code change.
// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 4: StepList's summary and reason lines wrap.
// Page 11: no all-caps labels — sentence case at 12 px.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: StepList — the same steps as a list, the open
// step's content under its row; StepBar's rules unchanged.

/**
 * The Auto flow's steps: ① Plan ─ ② Position ─ ③ Flyable space ─
 * ④ Auto-correct ─ ⑤ Fly.
 *
 * THE APP SHOWS StepList, further down. StepBar, the horizontal bar it replaced
 * in redesign v3, is not used today; its rules are the ones StepList follows:
 *
 * Adapted from the Zoomaa booking flow's stepper (booking_flow_screen.dart,
 * "An animated, tappable stepper"): each step is a real button, completed steps
 * carry a check, the current one is filled, and any step already reachable can
 * be jumped to. A step that cannot be reached yet is disabled WITH THE REASON —
 * as a tooltip and as words below the bar — never silently dead.
 *
 * aria-current="step" marks where the operator is (WAI-ARIA 1.2).
 *
 * THE BAR IS NEVER SQUEEZED (2026-10-05, design review): every label is shown whole. Wide, the
 * steps share the width; narrow, the bar scrolls sideways instead of
 * squashing — the list is never narrower than its own content (min-w-max).
 */

export type FlowStep = 1 | 2 | 3 | 4 | 5;

export type StepState = {
  step: FlowStep;
  label: string;
  done: boolean;
  /** One line under the label: what was chosen, or what the step does (StepList). */
  summary?: string;
  /** Why it cannot be opened now; null when it can. */
  blocked: string | null;
};

export function StepBar({ steps, current, onSelect }: {
  steps: StepState[];
  current: FlowStep;
  onSelect: (step: FlowStep) => void;
}) {
  const blockedHere = steps.find((s) => s.step === current + 1)?.blocked ?? null;
  return (
    <nav aria-label="Mission steps" className="grid min-w-0 gap-1.5">
      <div className="overflow-x-auto pb-1">
      <ol className="flex w-full min-w-max items-stretch">
        {steps.map((s, i) => {
          const active = s.step === current;
          return (
            <li key={s.step} className="flex flex-1 items-center">
              <button
                type="button"
                onClick={() => onSelect(s.step)}
                disabled={s.blocked !== null && !active}
                title={s.blocked ?? undefined}
                aria-current={active ? "step" : undefined}
                className={`flex min-h-10 flex-1 items-center gap-2 whitespace-nowrap border px-3 text-left text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : s.done
                      ? "border-[var(--primary)] bg-[var(--surface)] text-[var(--heading)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
                }`}
              >
                <span aria-hidden="true" className="mono inline-flex h-5 w-5 shrink-0 items-center justify-center border border-current text-[11px]">
                  {s.done && !active ? "✓" : s.step}
                </span>
                <span>{s.label}</span>
                {s.done && <span className="sr-only"> — done</span>}
              </button>
              {i < steps.length - 1 && (
                <span aria-hidden="true" className={`h-0.5 w-3 shrink-0 ${s.done ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
              )}
            </li>
          );
        })}
      </ol>
      </div>
      {blockedHere && (
        <p className="text-xs text-[var(--muted)]">
          Next: {blockedHere}
        </p>
      )}
    </nav>
  );
}

/**
 * The same steps as a list (redesign v3): one row per step, and the open step's
 * own content directly under its row. The rules are StepBar's, unchanged — a
 * step that cannot be opened yet is disabled with its reason on screen, back is
 * always allowed, and `onSelect` is the same setter.
 */
export function StepList({ steps, current, onSelect, children, action }: {
  steps: StepState[];
  current: FlowStep;
  onSelect: (step: FlowStep) => void;
  /** The open step's content. */
  children: React.ReactNode;
  /** Beside the first row's title — the flow's Full screen button. */
  action?: React.ReactNode;
}) {
  return (
    <ol aria-label="Mission steps" className="grid gap-2">
      {steps.map((s, i) => {
        const active = s.step === current;
        const disabled = s.blocked !== null && !active;
        return (
          <li key={s.step}
              className={`rounded-xl border bg-[var(--surface)] ${active ? "border-[var(--primary)]" : "border-[var(--border)]"}`}>
            <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
              <button
                type="button"
                onClick={() => onSelect(s.step)}
                disabled={disabled}
                title={s.blocked ?? undefined}
                aria-current={active ? "step" : undefined}
                aria-expanded={active}
                className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed"
              >
                <span aria-hidden="true"
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        s.done && !active
                          ? "bg-[var(--status-good)] text-[var(--on-primary)]"
                          : active
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "border border-[var(--border)] text-[var(--muted)]"
                      }`}>
                  {s.done && !active ? "✓" : s.step}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${disabled ? "text-[var(--muted)]" : ""}`}>{s.label}</span>
                  {/* Blocked, the reason is the line — said, not only a tooltip. */}
                  {(disabled ? s.blocked : s.summary) && (
                    // Wrapped, never clipped (redesign v3 page 4): the reason is meant to be
                    // read, and a mission name is data.
                    <span className="block text-xs leading-snug text-[var(--muted)] wrap-anywhere">{disabled ? s.blocked : s.summary}</span>
                  )}
                  {s.done && <span className="sr-only"> — done</span>}
                </span>
              </button>
              {i === 0 && action}
            </div>
            {active && <div className="border-t border-[var(--border)] p-3">{children}</div>}
          </li>
        );
      })}
    </ol>
  );
}
