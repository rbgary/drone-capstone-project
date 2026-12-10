// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Removed the "Recent flights" tile, which always showed the number of flights loaded (5).
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app: "the agent" and Supabase are not named on screen.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The latest temperature in the reader's unit, with a °C/°F toggle.

import Link from "next/link";
import { getDashboardSummary } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { ButtonLink, Panel, Stat } from "@/components/desk/ui";
import { PageHeader } from "@/components/ui/page-header";
import { FLIGHTS, SETUP } from "@/lib/routes";
import { batteryStatus, flightDuration, flightStatusLabel, flightTone } from "@/lib/flight-format";
import { LocalTime } from "@/components/ui/local-time";
import { convertTempOrNull, tempSymbol } from "@/lib/temperature";
import { getTempUnit } from "@/lib/temperature-server";
import { TempUnitToggle } from "@/components/ui/temp-unit-toggle";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const summary = await getDashboardSummary();
  const { latest, telemetry } = summary;

  const lastRow = telemetry.at(-1) ?? null;
  const battery = lastRow?.battery_v ?? null;
  // Stored in the flight's unit; shown in the reader's (lib/temperature.ts).
  const unit = await getTempUnit();
  const temp = convertTempOrNull(lastRow?.corrected_temp, latest?.temp_unit, unit);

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
      <PageHeader title="Dashboard" action={<TempUnitToggle unit={unit} />} />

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
            value={temp}
            digits={1}
            unit={tempSymbol(unit)}
            hint="Corrected for the drone's own heat"
          />
          <Stat label="Pressure" value={lastRow?.station_pressure_hpa ?? null} digits={1} unit="hPa" />
          <Stat
            label="Result"
            value={flightStatusLabel(latest.status)}
            tone={flightTone(latest.status)}
            hint={flightDuration(latest.started_at, latest.ended_at)}
          />
        </div>
      </Panel>

      <Panel title="Overview" action={<ButtonLink href={FLIGHTS}>See all flights</ButtonLink>}>
        {/* "Recent flights" was removed 2026-12-09: it counted the 5 flights this page loads,
            so it always read 5. With more time to test, a real total (a count query) could return. */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="Readings in the last flight" value={summary.sampleCount} digits={0} />
        </div>
      </Panel>
    </div>
  );
}
