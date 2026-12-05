// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Restyled to look like the desktop app (redesign v3): rounded cards, sentence-case labels, black Inter titles.

import type { ReactNode } from "react";

/**
 * The heading block every operator page opens with.
 *
 * Extracted once six pages needed it rather than on the second — the dashboard
 * wrote it inline first, and that copy stays as it is because it carries a
 * date subtitle none of the others do.
 *
 * The action sits top-right on every page, so the primary control is in the
 * same place whichever surface you are on.
 */
export function PageHeader({
  title,
  description,
  action,
  nav,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** The tab's switch between its pages (SectionSwitch), under the title as on the desktop. */
  nav?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="wrap-anywhere text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[var(--foreground)]">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">{description}</p>
        )}
      </div>
      {action}
      {nav && <div className="basis-full">{nav}</div>}
    </header>
  );
}
