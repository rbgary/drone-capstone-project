// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Restyled to look like the desktop app (redesign v3): rounded cards, sentence-case labels, black Inter titles.

import Link from "next/link";
import { getLatestZoneHealth, getZones } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { ZoneLegend, ZoneMap } from "@/components/ui/zone-map";
import { FLIGHTS, ZONES } from "@/lib/routes";
import { LocalTime } from "@/components/ui/local-time";

export const metadata = { title: "Zones" };

export default async function ZonesPage() {
  const [zones, health] = await Promise.all([getZones(), getLatestZoneHealth()]);

  if (zones.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader nav={<SectionSwitch section="missions" current={ZONES} />} title="Zones" />
        <EmptyState
          title="No zones defined"
          hint="Zones split the flight area into the parts the drone reports on. None have been added yet."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="missions" current={ZONES} />}
        title="Zones"
        description="The flight area from above. Each zone shows its most recent health estimate, from whichever flight last covered it."
      />

      {health.size === 0 && (
        <p
          role="status"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
        >
          No health estimates yet. The map fills in once the inspection pipeline runs
          inference after a flight. Flight telemetry is already available under{" "}
          <Link href={FLIGHTS} className="underline underline-offset-4">
            Flights
          </Link>
          .
        </p>
      )}

      <section aria-labelledby="map-heading" className="space-y-4">
        <h2 id="map-heading" className="sr-only">
          Zone map
        </h2>
        {/* Scrolls inside its box on a phone rather than shrinking the labels to ~6 px. */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Zone map"
          className="max-w-3xl overflow-x-auto [contain:paint] rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3"
        >
          <ZoneMap zones={zones} health={health} />
        </div>
        <ZoneLegend />
      </section>

      {/* The table view: every figure on the map, readable without colour. */}
      <section aria-labelledby="table-heading" className="space-y-3">
        <h2 id="table-heading" className="text-lg font-semibold text-[var(--foreground)]">
          All zones
        </h2>
        <div className="overflow-x-auto [contain:paint] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs text-[var(--muted)]">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Zone</th>
                <th scope="col" className="px-4 py-3 font-medium">Health score</th>
                <th scope="col" className="px-4 py-3 font-medium">Disease risk</th>
                <th scope="col" className="px-4 py-3 font-medium">Label</th>
                <th scope="col" className="px-4 py-3 font-medium">Bounds (m)</th>
                <th scope="col" className="px-4 py-3 font-medium">Estimated</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => {
                const p = health.get(z.id);
                return (
                  <tr key={z.id} className="border-t border-[var(--border)]">
                    <th scope="row" className="px-4 py-3 font-medium">{z.label}</th>
                    <td className="tabular px-4 py-3">{p?.health_score?.toFixed(2) ?? "—"}</td>
                    <td className="tabular px-4 py-3">{p?.disease_risk?.toFixed(2) ?? "—"}</td>
                    <td className="px-4 py-3">{p?.label ?? "—"}</td>
                    <td className="tabular px-4 py-3">
                      x {z.x_min} to {z.x_max}, y {z.y_min} to {z.y_max}
                    </td>
                    <td className="px-4 py-3">
                      {p ? (
                        <Link
                          href={`${FLIGHTS}/${p.flight_id}`}
                          className="inline-flex min-h-11 items-center underline underline-offset-4"
                        >
                          <LocalTime iso={p.created_at} />
                        </Link>
                      ) : (
                        "Never"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
