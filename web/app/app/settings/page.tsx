// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, and laid out as the desktop app's Settings: one card, a row per setting.

import { getDrones } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { AgentReachability } from "@/components/agent-reachability";
import { Panel, SettingRow, SettingsCard } from "@/components/desk/ui";
import { metresToFeet } from "@/lib/flight-format";
import {
  ALTITUDE_MAX_M,
  ALTITUDE_MIN_M,
  FENCE_HALF_EXTENT_M,
} from "@/lib/mission-plan";

export const metadata = { title: "Settings" };

/**
 * What the system is actually configured to do.
 *
 * Deliberately read-only. The limits the drone obeys are the agent's: a mission
 * is held to its room's boundary, and other flights to a default square
 * (backend/agent/dronedeck/flight/link.py). The numbers shown here are the
 * copies in lib/mission-plan.ts, where the highest height differs from the
 * agent's. The drone URI is the agent's too. A value edited and stored in a
 * browser would change nothing about how the drone flies, while looking as if
 * it had. Each setting says where it really lives and how to change it.
 */
export default async function SettingsPage() {
  const drones = await getDrones();
  const side = FENCE_HALF_EXTENT_M * 2;

  return (
    <div className="grid max-w-3xl gap-5">
      <PageHeader title="Settings" />

      {/* The desktop app's Settings: one card, a row per setting. */}
      <SettingsCard>
        <SettingRow title="Flight area"
                    detail={`${FENCE_HALF_EXTENT_M.toFixed(1)} m each way from the middle of the room (${metresToFeet(side).toFixed(1)} ft square). The drone will not take off on a route that leaves it.`}>
          <span className="tabular font-semibold">{side.toFixed(1)} × {side.toFixed(1)} m</span>
        </SettingRow>
        <SettingRow title="Lowest height" detail="Above the floor where the drone took off.">
          <span className="tabular font-semibold">{ALTITUDE_MIN_M.toFixed(2)} m</span>
        </SettingRow>
        <SettingRow title="Highest height" detail="Above the floor where the drone took off.">
          <span className="tabular font-semibold">{ALTITUDE_MAX_M.toFixed(2)} m</span>
        </SettingRow>
        <SettingRow title="Where these are set"
                    detail="On the drone's laptop, in the desktop app. Missions planned here are checked against the same limits." />
      </SettingsCard>

      <Panel title="Drone laptop" id="agent-heading"
             note="Whether the DroneDeck desktop app is running on this computer. It only answers on the laptop the radio is plugged into.">
        <AgentReachability />
      </Panel>

      <Panel title="Drones" id="drones-heading" bodyClassName="pb-1">
        {drones.length === 0 ? (
          <p className="px-5 pb-4 text-sm text-[var(--muted)]">
            No drones registered yet. The desktop app uses its usual radio channel until one is.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {drones.map((d) => (
              <SettingRow key={d.id} title={d.name} detail={d.notes ?? undefined}>
                <span className="tabular text-[var(--muted)]">{d.uri}</span>
              </SettingRow>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
