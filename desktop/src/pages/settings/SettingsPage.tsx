// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The DPP switch is removed: every flight is processed once it lands.
// The Web dashboard row moved to the sidebar.
// A Temperature unit row: °C or °F.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 18: dark mode is an On/Off switch; the DPP
// switch shows only On / Off.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New page for redesign v3: the account, dark mode, the
// DPP switch and the dashboard link, each the same control it was before, moved here.

/**
 * Settings — things set once and rarely changed.
 *
 * Nothing here is new behaviour. Each row is the control that used to live
 * somewhere else, mounted as it was:
 *
 *   Dark mode               an On/Off switch (DarkModeSwitch below), was at the foot of the sidebar.
 *   Temperature unit        °C or °F (2026-12-05): what the room temperature is
 *                           entered in, so what a flight is stored in, and what
 *                           every temperature is shown in (lib/tempUnit.ts).
 *   Account                 the operator signed in, and Sign out (also in the
 *                           account menu at the foot of the sidebar).
 *
 * The DPP switch was here until 2026-12-05 and is gone: the owner wants every
 * flight processed once it lands, so there is nothing to choose. The agent
 * processes by default (Session.processing_on).
 */

import type { Run } from "@/App";
import { api, type Session } from "@/lib/agent";
import { useEffect, useState } from "react";
import { Button, PageHeader, Switch } from "@/components/ui";
import { applyTheme, currentTheme, type Theme } from "@/lib/theme";
import { TempUnitToggle } from "@/components/TempUnit";

export function SettingsPage({ session, run }: { session: Session | null; run: Run }) {
  const operator = session?.operator ?? null;
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title="Settings" />
      <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <Row title="Account" detail={operator ? operator.email : "Not signed in. Sign in on Fly."}>
          {operator && <Button onClick={() => void run(api.signOut, "Sign out")}>Sign out</Button>}
        </Row>
        <Row title="Dark mode">
          <DarkModeSwitch />
        </Row>
        <Row title="Temperature unit" detail="Used for the room temperature you enter before a flight, which is the unit the flight is saved in, and for every temperature on screen.">
          <TempUnitToggle />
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

/** Dark mode as a switch that shows its state (redesign v3 page 18) — the same
 *  theme store as the old ThemeToggle, following the system until chosen. */
function DarkModeSwitch() {
  const [theme, setTheme] = useState<Theme>(() => currentTheme());
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setTheme(currentTheme());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  const dark = theme === "dark";
  return (
    <Switch on={dark} label="Dark mode" bare
            onClick={() => { const next: Theme = dark ? "light" : "dark"; applyTheme(next); setTheme(next); }} />
  );
}
