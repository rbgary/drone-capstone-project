// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Shows up to 500 sessions (was 50), so the whole log appears.
// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
// from design-rationale notes (dates and reasons kept); no code change.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, and the list drawn as the desktop app's Flights rows (components/desk/ui.tsx).

import { getRecentSessions } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { ListCard, ListRow, Panel, StatusDot } from "@/components/desk/ui";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { SESSIONS } from "@/lib/routes";
import { flightDuration } from "@/lib/flight-format";
import { LocalTime } from "@/components/ui/local-time";

export const metadata = { title: "Sessions" };

/**
 * Every session, newest first — Start session to End session, flying or not.
 * A flight is part of a session; this is the whole of it (2026-10-06, design review:
 * "everything in it, not just flights"). The page per session reads like the
 * flight page, over the session's own one-a-second vitals.
 */
export default async function SessionsPage() {
  // 500 since 2026-12-09 (was 50); getRecentSessions batches its flight lookup to allow it.
  const sessions = await getRecentSessions(500);

  if (sessions.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader nav={<SectionSwitch section="flights" current={SESSIONS} />} title="Sessions" description="Every session the desktop app has recorded." />
        <EmptyState
          title="No sessions recorded yet"
          hint="A session shows here once the desktop app starts one and uploads it."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="flights" current={SESSIONS} />}
        title="Sessions"
        description="Every session the desktop app has recorded, newest first, with or without a flight."
      />

      <Panel title="Sessions" bodyClassName="pb-1">
        <ListCard label="Recorded sessions, newest first">
          {sessions.map((s) => (
            <ListRow
              key={s.id}
              href={`${SESSIONS}/${s.id}`}
              title={<LocalTime iso={s.started_at} format="short" />}
              detail={s.ended_at ? flightDuration(s.started_at, s.ended_at) : "still open"}
              middle={s.operator_name || s.operator_email || "Not recorded"}
              middleDetail={`${s.mode_at_start ? s.mode_at_start.charAt(0).toUpperCase() + s.mode_at_start.slice(1) : "Mode not recorded"} · ${s.flight_count} flight${s.flight_count === 1 ? "" : "s"}`}
              status={<StatusDot tone={s.ended_at ? "good" : "warning"}>{s.ended_at ? "Ended" : "Open"}</StatusDot>}
            />
          ))}
        </ListCard>
      </Panel>
    </div>
  );
}
