// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app: no commands or Lighthouse terms on the page.

import { getDrones } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { AgentReachability } from "@/components/agent-reachability";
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
 * Deliberately read-only. The geofence the drone obeys is the agent's
 * `--fence` flag, and the drone URI is the agent's — a value edited and stored
 * in a browser would change nothing about how the drone flies, while looking
 * as if it had. Each setting says where it really lives and how to change it.
 */
export default async function SettingsPage() {
  const drones = await getDrones();
  const side = FENCE_HALF_EXTENT_M * 2;

  return (
    <div className="space-y-10">
      <PageHeader
        title="Settings"
        description="What the drone is set to do. These limits are set on the drone's laptop, not here."
      />

      <section aria-labelledby="agent-heading" className="space-y-3">
        <h2 id="agent-heading" className="text-lg font-semibold text-[var(--foreground)]">
          Drone laptop
        </h2>
        <AgentReachability />
      </section>

      <section aria-labelledby="fence-heading" className="space-y-3">
        <h2 id="fence-heading" className="text-lg font-semibold text-[var(--foreground)]">
          Flight area
        </h2>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--muted)]">Flight area</dt>
              <dd className="tabular mt-1 text-lg font-semibold">
                {side.toFixed(1)} × {side.toFixed(1)} m
              </dd>
              <dd className="text-xs text-[var(--muted)]">
                {FENCE_HALF_EXTENT_M.toFixed(1)} m each way from the middle of the room ·{" "}
                {metresToFeet(side).toFixed(1)} ft square
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Lowest altitude</dt>
              <dd className="tabular mt-1 text-lg font-semibold">{ALTITUDE_MIN_M.toFixed(2)} m</dd>
              <dd className="text-xs text-[var(--muted)]">above the floor at takeoff</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Highest altitude</dt>
              <dd className="tabular mt-1 text-lg font-semibold">{ALTITUDE_MAX_M.toFixed(2)} m</dd>
              <dd className="text-xs text-[var(--muted)]">above the floor at takeoff</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-[var(--muted)]">
            The drone will not take off on a route that leaves this area. Missions you plan here
            are checked against the same limits, so a problem shows up while you plan.
          </p>
        </div>
      </section>

      <section aria-labelledby="drones-heading" className="space-y-3">
        <h2 id="drones-heading" className="text-lg font-semibold text-[var(--foreground)]">
          Drones
        </h2>
        {drones.length === 0 ? (
          <p className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">
            No drones registered yet. The desktop app uses its usual radio channel until one is.
          </p>
        ) : (
          <div className="overflow-x-auto [contain:paint] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[var(--border)] text-xs text-[var(--muted)]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Name</th>
                  <th scope="col" className="px-4 py-3 font-medium">Radio address</th>
                  <th scope="col" className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {drones.map((d) => (
                  <tr key={d.id} className="border-t border-[var(--border)]">
                    <th scope="row" className="px-4 py-3 font-medium">{d.name}</th>
                    <td className="tabular px-4 py-3">{d.uri}</td>
                    <td className="px-4 py-3">{d.notes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
