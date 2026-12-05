// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The bar across the top of every signed-in page,
// in the place and style of the desktop app's FlightStrip.

// PARITY: desktop/src/components/FlightStrip.tsx
import { getRecentFlights } from "@/lib/queries";
import { flightStatusLabel, flightTone } from "@/lib/flight-format";
import { LocalTime } from "@/components/ui/local-time";
import { ButtonLink, StatusDot, type Tone } from "@/components/desk/ui";
import { FLIGHTS, PLAN } from "@/lib/routes";
import { NotificationBell } from "./notifications";

/**
 * The desktop app's top strip, for the website. The desktop shows the drone's
 * own state; the website cannot reach the drone, so it shows what it does know:
 * the latest flight, flying now or how it ended. Right: the bell and the page's
 * main way forward (Plan a mission), where the desktop keeps End session.
 *
 * Never fails the page: if the flights cannot be read, the strip says so.
 */
export async function OperatorTopStrip({ isOperator }: { isOperator: boolean }) {
  let latest: Awaited<ReturnType<typeof getRecentFlights>>[number] | null = null;
  let unreadable = false;
  try {
    latest = (await getRecentFlights(1))[0] ?? null;
  } catch {
    unreadable = true;
  }
  const tone: Tone = latest ? (latest.status === "running" ? "good" : flightTone(latest.status)) : "idle";

  return (
    <header className="sticky top-0 z-30 flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
        {unreadable ? (
          <StatusDot tone="warning">Flights could not be loaded</StatusDot>
        ) : latest ? (
          <>
            <StatusDot tone={tone}>
              {latest.status === "running" ? "Flying now" : `Last flight ${flightStatusLabel(latest.status).toLowerCase()}`}
            </StatusDot>
            <a href={`${FLIGHTS}/${latest.id}`} className="text-[var(--muted)] hover:text-[var(--foreground)]">
              <LocalTime iso={latest.started_at} format="short" />
            </a>
          </>
        ) : (
          <StatusDot tone="idle">No flights yet</StatusDot>
        )}
      </div>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 text-sm">
        {isOperator && <NotificationBell placement="below" />}
        {isOperator && <ButtonLink href={PLAN}>Plan a mission</ButtonLink>}
      </div>
    </header>
  );
}
