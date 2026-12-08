// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New page for redesign v3: Sessions and Playback as two
// views of one Flights page, each showing exactly the list it showed before.

/**
 * Flights — what happened when you flew.
 *
 *   Sessions     this computer's sessions (SessionsPage.tsx), and one session
 *   All flights  everyone's flights, this laptop's files first then Supabase
 *                (PlaybackPage.tsx), and one flight played back
 *
 * The two lists are NOT merged: they read different stores (the agent's local
 * history vs. this laptop + Supabase), so one list would change what is shown.
 */

import type { Run } from "@/App";
import type { Mode, Session } from "@/lib/agent";
import { PageHeader, Segmented } from "@/components/ui";
import { DashboardLink } from "@/pages/sessions/parts";
import { SessionsPage } from "@/pages/sessions/SessionsPage";
import { PlaybackPage } from "@/pages/playback/PlaybackPage";

export type FlightsView = "sessions" | "all";

const VIEWS = [
  { key: "sessions", label: "Sessions · this computer" },
  { key: "all", label: "All flights · everyone" },
] as const;

export function FlightsPage({ view, onView, refreshKey, mode, sessionId, onSelectSession, session = null, run = null, openFlightId = null }: {
  /** A flight to open inside the selected session (View results on photos). */
  openFlightId?: string | null;
  session?: Session | null;
  run?: Run | null;
  view: FlightsView;
  onView: (view: FlightsView) => void;
  refreshKey: unknown;
  mode: Mode;
  sessionId: string | null;
  onSelectSession: (id: string | null) => void;
}) {
  return (
    <div className="grid gap-5">
      {/* Inside one session there is nothing to switch between. */}
      {!(view === "sessions" && sessionId) && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PageHeader title="Flights" />
            <DashboardLink>View all in the dashboard</DashboardLink>
          </div>
          <Segmented label="Which flights" options={VIEWS} value={view} onChange={onView} />
        </>
      )}
      {view === "sessions"
        ? <SessionsPage refreshKey={refreshKey} mode={mode} selectedId={sessionId} onSelect={onSelectSession}
                        session={session} run={run} openFlightId={openFlightId} />
        : <PlaybackPage refreshKey={refreshKey} mode={mode} />}
    </div>
  );
}
