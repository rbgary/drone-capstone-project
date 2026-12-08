// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The live temperature in the reader's unit, with a °C/°F toggle.

import { getFlightTelemetry, getRunningFlight, getZones } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { LIVE } from "@/lib/routes";
import { LiveView } from "@/components/live-view";
import { LocalTime } from "@/components/ui/local-time";
import { getTempUnit } from "@/lib/temperature-server";
import { TempUnitToggle } from "@/components/ui/temp-unit-toggle";

export const metadata = { title: "Live" };

export default async function LivePage() {
  const [flight, zones] = await Promise.all([getRunningFlight(), getZones()]);
  // The readings so far are read on the server, so the page opens mid-flight
  // with the whole track drawn instead of starting from the next packet.
  const initial = flight ? await getFlightTelemetry(flight.id) : [];
  const unit = await getTempUnit();

  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="fly" current={LIVE} />}
        title="Live"
        description={
          flight ? (
            <>
              Flight started <LocalTime iso={flight.started_at} />. Readings arrive from the drone&apos;s laptop
              as they are recorded.
            </>
          ) : (
            "Telemetry from the drone as it flies."
          )
        }
        action={<TempUnitToggle unit={unit} />}
      />
      <LiveView flight={flight} initial={initial} zones={zones} shown={unit} />
    </div>
  );
}
