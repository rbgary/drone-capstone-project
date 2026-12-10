// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Shows up to 500 flights (was 50), so the whole log appears.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, and the list drawn as the desktop app's Flights rows (components/desk/ui.tsx).
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The room temperature column in the reader's unit, with a °C/°F toggle.

import { getRecentFlights } from "@/lib/queries";
import { EmptyState } from "@/components/ui/states";
import { ListCard, ListRow, Panel, StatusDot } from "@/components/desk/ui";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { FLIGHTS } from "@/lib/routes";
import { flightDuration, flightStatusLabel, flightTone } from "@/lib/flight-format";
import { LocalTime } from "@/components/ui/local-time";
import { formatTemp } from "@/lib/temperature";
import { getTempUnit } from "@/lib/temperature-server";
import { TempUnitToggle } from "@/components/ui/temp-unit-toggle";

export const metadata = { title: "Flights" };

export default async function FlightsPage() {
  // 500 since 2026-12-09 (was 50, which stopped at early December). With more time to test,
  // page through older flights instead of one long list.
  const flights = await getRecentFlights(500);
  const unit = await getTempUnit();

  if (flights.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader nav={<SectionSwitch section="flights" current={FLIGHTS} />} title="Flights" description="Every flight the drone has recorded." />
        <EmptyState
          title="No flights recorded yet"
          hint="A flight shows here as soon as the desktop app finishes it and uploads its readings."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="flights" current={FLIGHTS} />}
        title="Flights"
        description="Every flight the drone has recorded, newest first."
        action={<TempUnitToggle unit={unit} />}
      />

      <Panel title={`${flights.length} most recent flight${flights.length === 1 ? "" : "s"}`} bodyClassName="pb-1">
        <ListCard label="Recorded flights, newest first">
          {flights.map((flight) => (
            <ListRow
              key={flight.id}
              href={`${FLIGHTS}/${flight.id}`}
              title={<LocalTime iso={flight.started_at} format="short" />}
              detail={`${flightDuration(flight.started_at, flight.ended_at)}${
                flight.ambient_start != null ? ` · room ${formatTemp(flight.ambient_start, flight.temp_unit, unit)}` : ""
              }`}
              middle={flight.operator_name || flight.operator_email || "Not recorded"}
              middleDetail={flight.operator_name && flight.operator_email && flight.operator_name !== flight.operator_email ? flight.operator_email : undefined}
              /* Icon + word: a failed flight is never signalled by colour alone. */
              status={<StatusDot tone={flightTone(flight.status)}>{flightStatusLabel(flight.status)}</StatusDot>}
            />
          ))}
        </ListCard>
      </Panel>
    </div>
  );
}
