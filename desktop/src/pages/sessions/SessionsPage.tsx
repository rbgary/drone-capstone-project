// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The session's temperature range is shown in the chosen unit.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 11: no all-caps labels — sentence case at 12 px.
// Page 12: flights named by flightLabel, results by flightOutcomeLabel; Refresh in the card header.
// Page 13: each flight's badge is an icon of its kind; a hover test is labelled as one, not "Mission".
// Page 14: the flight page is told who flew it.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: flights labelled and opened to their Results and
// Replay, mission names from the saved missions, Session readings as its own section; shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

/** Every session this computer recorded, and one session in full. */

import { useCallback, useEffect, useState } from "react";
import type { Run } from "@/App";
import { AgentError, api, type FlightRecord, type Mode, type Session, type SessionRecord } from "@/lib/agent";
import { endReasonLabel, flightOutcomeLabel, formatDateTime, formatDuration, formatNumber, formatTime } from "@/lib/format";
import { Button, Message, PageHeader, Panel, Spinner, Stat, StatusDot } from "@/components/ui";
import { WINDOWS, WINDOW_VARIABLES } from "@/pages/windows/SensorWindow";
import { flightLabel, useMissionNames } from "./AllFlights";
import { NAV_GROUPS } from "@/components/nav-items";
import { convertTemp, tempSymbol, useTempUnit } from "@/lib/tempUnit";

/** The kind of flight, for its badge and label (redesign v3 page 13): a
 *  mission, the hover test, or Manual — an icon in the badge, not the number
 *  the label already says. */
function flightKind(f: FlightRecord): { label: string; icon: string } {
  const icon = (key: string) => NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === key)?.icon ?? "";
  if (f.program?.startsWith("mission:")) return { label: "Mission", icon: icon("missions") };
  if (f.program === "hover-test") return { label: "Hover test", icon: icon("fly") };
  return { label: f.mode === "manual" ? "Manual" : "Program", icon: icon("fly") };
}
import { FlightPage } from "@/pages/flights/FlightPage";
import {
  Disclosure, HiddenByMode, Load, LoadState, MODE_LABEL, ReadingsTable, SessionRow,
  useSessions,
} from "./parts";

export function SessionsPage({ refreshKey, mode, selectedId, onSelect, session = null, run = null, openFlightId = null }: {
  /** Open this flight of the selected session straight away (View results). */
  openFlightId?: string | null;
  /** For a flight's Results (FlightPage): the live session and `run`. */
  session?: Session | null;
  run?: Run | null;
  refreshKey: unknown;
  mode: Mode;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [allModes, setAllModes] = useState(false);
  const filter = allModes ? null : mode;
  const { state, hidden, reload } = useSessions(200, refreshKey, filter);

  if (selectedId) {
    return <SessionDetail key={`${selectedId}:${openFlightId ?? ""}`} id={selectedId} mode={filter}
                          onBack={() => onSelect(null)} session={session} run={run} openFlightId={openFlightId} />;
  }

  return (
    <div className="grid gap-4">
      {/* The title and the dashboard link are Flights' (redesign v3). */}
      <HiddenByMode mode={mode} hidden={hidden} onShowAll={() => setAllModes(true)} />

      {/* Refresh in the card's header, as on All flights (redesign v3 page 12). */}
      <Panel title={allModes ? "All sessions" : `${MODE_LABEL[mode]} sessions`}
             action={<Button onClick={() => void reload()}>Refresh</Button>}>
        <LoadState
          state={state}
          reload={reload}
          empty={state.kind === "ready" && state.data.length === 0}
          emptyText={<p>No sessions on this computer yet.</p>}
        >
          {(records) => (
            <ul className="-mx-5 divide-y divide-[var(--border)]">
              {records.map((r) => <SessionRow key={r.id} record={r} onOpen={() => onSelect(r.id)} />)}
            </ul>
          )}
        </LoadState>
      </Panel>
    </div>
  );
}


function SessionDetail({ id, mode, onBack, session, run, openFlightId }: {
  id: string; mode: Mode | null; onBack: () => void; session: Session | null; run: Run | null;
  openFlightId: string | null;
}) {
  const [state, setState] = useState<Load<SessionRecord>>({ kind: "loading" });
  // A flight being played back replaces the session's page; Back returns to it.
  const [playing, setPlaying] = useState<FlightRecord | null>(null);
  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ready", data: await api.readSession(id) });
    } catch (e) {
      setState({ kind: "error", message: e instanceof AgentError ? e.message : "Could not load this session." });
    }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const names = useMissionNames();
  // Opened for one flight (View results on its photos): go straight to it.
  useEffect(() => {
    if (state.kind !== "ready" || !openFlightId) return;
    const f = state.data.flights.find((x) => x.id === openFlightId);
    if (f) setPlaying(f);
  }, [state, openFlightId]);

  // The flight opened from this session: its Results and Replay (redesign v3).
  if (playing) {
    return <FlightPage flight={playing} title={flightLabel(playing, names)} sessionId={id}
                       operator={state.kind === "ready" ? state.data.operator_name ?? state.data.operator_email : null}
                       session={session} run={run} onBack={() => setPlaying(null)} />;
  }

  return (
    <div className="grid gap-4">
      <div>
        <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]">
          ← All sessions
        </button>
      </div>
      {state.kind === "loading" && <Spinner label="Loading the session…" />}
      {state.kind === "error" && (
        <div className="grid gap-3">
          <Message tone="critical" text={state.message} />
          <div><Button onClick={() => void load()}>Try again</Button></div>
        </div>
      )}
      {state.kind === "ready" && <SessionDetailBody record={state.data} mode={mode} onPlay={setPlaying} names={names} />}
    </div>
  );
}

function SessionDetailBody({ record, mode, onPlay, names }: {
  record: SessionRecord;
  mode: Mode | null;
  onPlay: (flight: FlightRecord) => void;
  names: Map<string, string>;
}) {
  const s = record.summary;
  // temp_min_c / temp_max_c are the drone's raw °C; shown in the chosen unit.
  const [unit] = useTempUnit();
  return (
    <>
      <PageHeader title={`Session · ${formatDateTime(record.started_at)}`}>
        {record.operator_name ?? record.operator_email}
      </PageHeader>

      {/* One row of eight rather than two of four: the whole summary of a
          session should be readable without the eye travelling down a column. */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
        <Stat label="Started" value={formatTime(record.started_at)} />
        <Stat label="Ended" value={record.ended_at ? formatTime(record.ended_at) : "Running"}
              hint={endReasonLabel(record.end_reason)} />
        <Stat label="Duration" value={formatDuration(record.duration_s)} />
        <Stat label="Flights" value={String(record.flights.length)}
              hint={`${record.mode === "auto" ? "Auto" : "Manual"}${record.assisted ? "" : " · unassisted"}`} />
        <Stat label="Battery start" value={s.battery_start_v} unit="V" />
        <Stat label="Battery lowest" value={s.battery_min_v} unit="V" />
        <Stat label="Highest" value={s.max_height_m} unit="m" />
        <Stat label="Temperature" value={s.temp_min_c != null ? `${formatNumber(convertTemp(s.temp_min_c, "C", unit), 1)}–${formatNumber(convertTemp(s.temp_max_c, "C", unit), 1)}` : null}
              unit={tempSymbol(unit)} />
      </section>

      <Panel title={`Flights in this session · ${record.flights.filter((f) => !mode || f.mode === mode).length}`}>
        {record.flights.filter((f) => !mode || f.mode === mode).length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No {mode ? `${MODE_LABEL[mode].toLowerCase()} ` : ""}flights in this session — checks only.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {record.flights.filter((f) => !mode || f.mode === mode).map((f, index) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--surface-2)] text-[var(--primary)]">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d={flightKind(f).icon} fillRule="evenodd" clipRule="evenodd" /></svg>
                  </span>
                  <span className="min-w-0">
                    {/* Labelled as a flight, so a mission's name in the list is
                        not read as a session or a mission plan (redesign v3). */}
                    <span className="block text-[11px] font-semibold text-[var(--muted)]">
                      Flight {index + 1} · {flightKind(f).label}
                    </span>
                    <span className="block font-medium">{flightLabel(f, names)}</span>
                    <span className="block text-[var(--muted)]">
                      {formatTime(f.started_at)} – {formatTime(f.ended_at)}
                    </span>
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <StatusDot tone={f.abort_reason ? "warning" : "good"}>{flightOutcomeLabel(f.outcome, f.abort_reason)}</StatusDot>
                  <Button onClick={() => onPlay(f)} title="This flight's results and replay">Open flight</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-0.5 pt-2">
        <h2 className="text-[15px] font-semibold">Session readings</h2>
        <p className="text-sm text-[var(--muted)]">Everything recorded in this session: all flights, and the time on the ground between them.</p>
      </div>

      {WINDOWS.map((w) => (
        <Disclosure
          key={w.key}
          open={false}
          summaryClassName="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5"
          summary={
            <>
              <span className="text-sm font-semibold">
                {w.label} readings
              </span>
              <span aria-hidden="true" className="text-[var(--muted)] transition-transform group-open:rotate-90">›</span>
            </>
          }
        >
          {() => <ReadingsTable sessionId={record.id} variables={WINDOW_VARIABLES[w.key]} mode={mode} />}
        </Disclosure>
      ))}
    </>
  );
}
