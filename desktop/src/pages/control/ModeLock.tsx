// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

/**
 * The Control page of the mode the open session does NOT belong to.
 *
 * A session stays in the mode it started in (lib/sessionMode.ts; the agent
 * refuses a change). So instead of the other mode's controls — which would
 * act on a session checked under different rules — this page says which
 * session is open and offers the way back to it. Land and Emergency stop stay
 * in the flight strip at the top, as on every page.
 */

import type { Mode, Session } from "@/lib/agent";
import { modeName } from "@/lib/sessionMode";
import { Button, PageHeader, Panel } from "@/components/ui";

export function ModeLock({ session, looking, onBack }: {
  session: Session;
  /** The mode whose page the operator chose to look at. */
  looking: Mode;
  onBack: () => void;
}) {
  const open = modeName(session.mode);
  const other = modeName(looking);
  return (
    <div className="grid gap-5">
      <PageHeader eyebrow={other} title="Control" />
      <Panel title={`${other} is closed while a ${open} session is open`} bodyClassName="grid gap-3 px-4 py-4">
        <p className="text-sm">End the {open} session first, then start one in {other}.</p>
        <div>
          <Button variant="primary" onClick={onBack}>Go to {open}</Button>
        </div>
      </Panel>
    </div>
  );
}
