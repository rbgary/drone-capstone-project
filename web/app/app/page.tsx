// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app: "the agent" and Supabase are not named on screen.

import Link from "next/link";
import { getDashboardSummary } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { ButtonLink, Panel, Stat } from "@/components/desk/ui";
import { PageHeader } from "@/components/ui/page-header";
import { FLIGHTS, SETUP } from "@/lib/routes";
import { batteryStatus, flightStatusLabel, flightTone } from "@/lib/flight-format";
import { LocalTime } from "@/components/ui/local-time";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const summary = await getDashboardSummary();
  const { latest, telemetry } = summary;

  const lastRow = telemetry.at(-1) ?? null;
  const battery = lastRow?.battery_v ?? null;
  const unit = latest?.temp_unit ?? "C";

  if (!latest) {
    return (
      <EmptyState
        title="No flights recorded yet"
        hint="Once the drone completes a flight, its telemetry appears here."
        action={
          <Link
            href={SETUP}
            className="inline-flex min-h-11 items-center rounded-lg bg-[var(--primary)] px-5 font-medium text-[var(--on-primary)]"
          >
            Set up the system
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" />

      {/* The desktop app's Home: panels of Stat cards. */}
      <Panel title={<>Last flight · <LocalTime iso={latest.started_at} format="short" /></>}
             action={<ButtonLink href={`${FLIGHTS}/${latest.id}`}>Open the flight</ButtonLink>}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Battery"
            value={battery}
            unit="V"
            tone={batteryStatus(battery)}
            hint={battery !== null && battery < 3.75 ? "Too low to take off" : battery !== null ? "OK to fly" : undefined}
          />
          <Stat
            label="Room temp"
            value={lastRow?.corrected_temp ?? null}
            digits={1}
            unit={`°${unit}`}
            hint="Corrected for the drone's own heat"
          />
          <Stat label="Pressure" value={lastRow?.station_pressure_hpa ?? null} digits={1} unit="hPa" />
          <Stat
            label="Result"
            value={flightStatusLabel(latest.status)}
            tone={flightTone(latest.status)}
            hint={`${summary.sampleCount} readings`}
          />
        </div>
      </Panel>

      <Panel title="Overview" action={<ButtonLink href={FLIGHTS}>See all flights</ButtonLink>}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Recent flights" value={summary.flightCount} digits={0} hint="The last few recorded" />
          <Stat label="Zones mapped" value={summary.zoneCount} digits={0} />
          <Stat
            label="Missions waiting"
            value={summary.queued}
            digits={0}
            hint={summary.queued > 0 ? "Waiting for the drone's laptop" : "None waiting"}
          />
        </div>
      </Panel>
    </div>
  );
}
