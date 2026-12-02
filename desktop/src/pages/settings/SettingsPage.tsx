// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New page for redesign v3: the account, dark mode, the
// DPP switch and the dashboard link, each the same control it was before, moved here.

/**
 * Settings — things set once and rarely changed.
 *
 * Nothing here is new behaviour. Each row is the control that used to live
 * somewhere else, mounted as it was:
 *
 *   Process flights (DPP)   ProcessingSwitch from DataPipeline.tsx, with its own
 *                           note — your choice until the session ends, a change
 *                           while flying applies to the next flight, signed out
 *                           it cannot be changed. Was at the top of Control.
 *   Dark mode               ThemeToggle, was at the foot of the sidebar.
 *   Web dashboard           openDashboard, was at the foot of the sidebar.
 *   Account                 the operator signed in, and Sign out (also in the
 *                           account menu at the foot of the sidebar).
 */

import type { Run } from "@/App";
import { api, type Session } from "@/lib/agent";
import { openDashboard } from "@/lib/web";
import { Button, PageHeader } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProcessingSwitch } from "@/pages/control/DataPipeline";

export function SettingsPage({ session, run }: { session: Session | null; run: Run }) {
  const operator = session?.operator ?? null;
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title="Settings" />
      <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <Row title="Account" detail={operator ? operator.email : "Not signed in. Sign in on Fly."}>
          {operator && <Button onClick={() => void run(api.signOut, "Sign out")}>Sign out</Button>}
        </Row>
        <Row title="Appearance">
          <div className="w-44"><ThemeToggle wide /></div>
        </Row>
        <Row title="Process flights (DPP)" detail="Turns a flight's readings into results for each inspection point, once it has landed.">
          {session && <ProcessingSwitch session={session} run={run} />}
        </Row>
        <Row title="Web dashboard" detail="Everyone's flights, results and photos, in the browser.">
          <Button onClick={() => void openDashboard("/app")}>Open ↗</Button>
        </Row>
      </ul>
    </div>
  );
}

function Row({ title, detail, children }: { title: string; detail?: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {detail && <p className="text-sm text-[var(--muted)]">{detail}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">{children}</div>
    </li>
  );
}
