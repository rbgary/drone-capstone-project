// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app: "the agent" and Supabase are not named on screen.

import { getMissions, getZones, isOperator } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { PLAN } from "@/lib/routes";
import { MissionPlanner } from "@/components/mission-planner";
import { MissionQueue } from "@/components/mission-queue";

export const metadata = { title: "Plan a mission" };

export default async function PlanPage() {
  const [zones, missions, operator] = await Promise.all([getZones(), getMissions(20), isOperator()]);

  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="missions" current={PLAN} />}
        title="Plan a mission"
        description="Choose zones in the order the drone should visit them. The drone's laptop picks up the mission and flies it."
      />

      {zones.length === 0 ? (
        <EmptyState
          title="No zones to plan over"
          hint="Missions are built from zones, and none have been added yet."
        />
      ) : (
        // The operator check here only shapes the UI. Queuing is enforced by
        // RLS in Postgres, whatever this page shows.
        <MissionPlanner zones={zones} canQueue={operator} />
      )}

      <section aria-labelledby="queue-heading" className="space-y-3">
        <h2 id="queue-heading" className="text-lg font-semibold text-[var(--foreground)]">
          Recent missions
        </h2>
        <MissionQueue missions={missions} canQueue={operator} />
      </section>
    </div>
  );
}
