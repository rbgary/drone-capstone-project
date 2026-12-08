// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The desktop app's building blocks, copied so the
// website's signed-in pages are built from the same parts and look like the desktop app.

// PARITY: desktop/src/components/ui.tsx
/**
 * The desktop app's small pieces (desktop/src/components/ui.tsx), copied
 * verbatim where they can be so the signed-in website looks like the desktop
 * app (2026-12-05: the team may be graded on the website). Change a style
 * here and there together.
 *
 * Adapted only where the web forces it: `ButtonLink` (a page link that looks
 * like the desktop's Button), `ListRow` (the desktop Flights list's row, as a
 * link to the record) and `SettingRow` (the desktop Settings row). No state, so
 * every piece works in a server component.
 *
 * The rules come with them: the label is muted, the figure never is; a missing
 * value is stated, not blank; status is icon + words, never colour alone.
 */

import Link from "next/link";
import type { ReactNode } from "react";

export type Tone = "good" | "warning" | "serious" | "critical" | "idle";

/** Shape AND colour, so a status never rests on colour alone (WCAG 1.4.1). */
export const TONE_ICON: Record<Tone, string> = {
  good: "●", warning: "▲", serious: "▲", critical: "■", idle: "○",
};

export const TONE_COLOR: Record<Tone, string> = {
  good: "var(--status-good)",
  warning: "var(--status-warning)",
  serious: "var(--status-serious)",
  critical: "var(--status-critical)",
  idle: "var(--muted)",
};

export function StatusDot({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" style={{ color: TONE_COLOR[tone] }}>{TONE_ICON[tone]}</span>
      <span>{children}</span>
    </span>
  );
}

export function Stat({
  label, value, unit, tone, hint, digits = 2, className = "",
}: {
  label: string;
  value: number | string | null | undefined;
  unit?: string;
  tone?: Tone;
  hint?: string;
  digits?: number;
  className?: string;
}) {
  const missing = value === null || value === undefined || value === "";
  const shown = typeof value === "number" ? value.toFixed(digits) : value;
  const isText = typeof value === "string";

  return (
    <div className={`min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 ${className}`}>
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
        <span
          className={`min-w-0 font-semibold ${
            isText ? "text-base wrap-anywhere" : "tabular text-[24px] leading-none"
          } ${missing ? "text-[var(--muted)]" : "text-[var(--foreground)]"}`}
        >
          {missing ? "—" : shown}
        </span>
        {unit && !missing && <span className="text-sm text-[var(--muted)]">{unit}</span>}
      </p>
      {tone && (
        <p className="mt-2 text-xs font-medium">
          <StatusDot tone={tone}>{hint ?? ""}</StatusDot>
        </p>
      )}
      {!tone && hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}
      {missing && !hint && <p className="mt-1 text-xs text-[var(--muted)]">No reading</p>}
    </div>
  );
}

export function Panel({
  title, children, action, note, className = "", bodyClassName = "", id,
}: {
  title: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  note?: ReactNode;
  className?: string;
  /** For a body that owns its own padding: a list of rows, a table. */
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-1 pt-4">
        <h2 id={id} className="min-w-0 text-[15px] font-semibold text-[var(--foreground)]">{title}</h2>
        {action}
      </div>
      {note && <p className="max-w-3xl px-5 pt-2 text-sm leading-relaxed text-[var(--muted)]">{note}</p>}
      <div className={bodyClassName || "px-5 pb-5 pt-3"}>{children}</div>
    </section>
  );
}

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 text-sm font-medium";
const BUTTON_STYLE = {
  primary: "border-transparent bg-[var(--primary)] text-[var(--on-primary)]",
  secondary: "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-2)]",
} as const;

/** A link that looks like the desktop's Button. */
export function ButtonLink({ href, children, variant = "secondary", external = false }: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof BUTTON_STYLE;
  external?: boolean;
}) {
  const className = `${BUTTON} ${BUTTON_STYLE[variant]}`;
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>
  ) : (
    <Link href={href} className={className}>{children}</Link>
  );
}

/** One row of the desktop's list cards (Flights, Sessions): the time on the
 *  left in bold with its detail beneath, who in the middle, status on the
 *  right. The whole row opens the record. */
export function ListRow({ href, title, detail, middle, middleDetail, status, statusDetail }: {
  href: string;
  title: ReactNode;
  detail?: ReactNode;
  middle?: ReactNode;
  middleDetail?: ReactNode;
  status?: ReactNode;
  statusDetail?: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="grid min-h-14 gap-x-6 gap-y-1 px-4 py-3 text-sm hover:bg-[var(--surface-2)] sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_9rem]"
      >
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          {detail && <span className="block text-xs text-[var(--muted)]">{detail}</span>}
        </span>
        <span className="min-w-0">
          {middle && <span className="block wrap-anywhere">{middle}</span>}
          {middleDetail && <span className="block text-xs text-[var(--muted)]">{middleDetail}</span>}
        </span>
        <span className="min-w-0 sm:text-right">
          {status && <span className="block font-medium">{status}</span>}
          {statusDetail && <span className="tabular block text-xs text-[var(--muted)]">{statusDetail}</span>}
        </span>
      </Link>
    </li>
  );
}

/** The desktop's list card: rows divided by a line, inside one rounded card. */
export function ListCard({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-[var(--border)] overflow-hidden">
      {children}
    </ul>
  );
}

/** One row of the desktop's Settings card: what it is on the left, its value
 *  or action on the right. */
export function SettingRow({ title, detail, children }: {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {detail && <div className="text-sm text-[var(--muted)]">{detail}</div>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-3 text-sm">{children}</div>}
    </li>
  );
}

export function SettingsCard({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      {children}
    </ul>
  );
}
