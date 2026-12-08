// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Supabase's failure reads as the agent's plain reason, never a class name (redesign v3).
// Page 12: mission names instead of tags (flightLabel), plain flight results, the same row style as Sessions.

/**
 * ALL FLIGHTS — every flight that can be played back: this laptop's and
 * everyone's in Supabase, each once (GET /history/flights, agent
 * playback.list_flights). Sessions › All flights.
 *
 * A flight on this laptop plays from here — instant, complete, offline — and
 * says how far its upload has got; every other one plays from Supabase:
 * anyone's, and this account's from another computer or after the files here
 * were deleted. Signed out or offline, this laptop's flights still list, and
 * a line says why the rest do not.
 *
 * Filters by person and by mode. Mode starts on the sidebar's Auto/Manual
 * toggle, like every history view, and can be widened to both.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { AgentError, api, type FlightList, type FlightListItem, type Mode } from "@/lib/agent";
import { flightOutcomeLabel, formatDateTime, formatTime } from "@/lib/format";
import { useWindowState } from "@/lib/windowState";
import { Button, Message, Panel, StatusDot } from "@/components/ui";
import { LoadState, MODE_LABEL, type Load } from "./parts";

function who(f: FlightListItem): string {
  return f.operator_name && f.operator_name !== f.operator_email
    ? f.operator_name
    : f.operator_email ?? "Unknown";
}

/** A mission flight's tag, as the agent records it: "mission:<id>@r<rev>",
 *  sometimes with " — <name>" after it. Data, never shown (redesign v3 page 12). */
const MISSION_TAG = /^mission:([^@\s]+)@r\d+(?:\s+—\s+(.+))?$/;

/**
 * What a flight is called (redesign v3 page 12): the saved mission's name, else
 * the name its tag carries, else "A mission no longer on this computer" — never
 * the tag itself, though the PDF's page 13 fell back to it (operator-text.txt).
 */
export function flightLabel(f: Pick<FlightListItem, "program" | "mode">, names?: Map<string, string>): string {
  const tag = f.program?.match(MISSION_TAG);
  if (tag) return names?.get(tag[1]) || tag[2]?.trim() || "A mission no longer on this computer";
  if (f.program === "hover-test") return "Hover test";
  return f.program ?? (f.mode === "manual" ? "Manual flight" : "Program");
}

/** Kept for its callers: the label without a names lookup. */
export function flightTitle(f: Pick<FlightListItem, "program" | "mode">): string {
  return flightLabel(f);
}

/** The saved missions' names by id — a lookup only; if it fails, the names
 *  the tags carry show (moved here from SessionsPage for both lists). */
export function useMissionNames(): Map<string, string> {
  const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    api.missions().then((list) => setNames(new Map(list.map((m) => [m.id, m.name])))).catch(() => undefined);
  }, []);
  return names;
}

function Where({ f }: { f: FlightListItem }) {
  if (!f.on_this_computer) return <StatusDot tone="idle">In Supabase</StatusDot>;
  if (f.upload === "uploading") return <StatusDot tone="warning">On this computer · uploading</StatusDot>;
  if (f.in_supabase || f.upload === "uploaded") return <StatusDot tone="good">On this computer · uploaded</StatusDot>;
  return <StatusDot tone="idle">On this computer</StatusDot>;
}

// PARITY: desktop/src/pages/sessions/parts.tsx
// SessionRow's layout — time, who and what, outcome — for one flight, with
// Play back instead of opening a session.
function FlightRow({ f, onPlay, names }: { f: FlightListItem; onPlay: (f: FlightListItem) => void; names: Map<string, string> }) {
  return (
    // By the list's own width (design/layout.txt), not the window's: four
    // columns in a wide list; stacked in a narrow one, where four squeezed an
    // email to "gmail.c / om" at 720 px (measured 2026-10-11).
    <li className="grid items-center gap-x-6 gap-y-2 px-4 py-2.5 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{formatDateTime(f.started_at)}</span>
        <span className="block text-xs text-[var(--muted)]">
          {f.ended_at ? `to ${formatTime(f.ended_at)}` : "No end recorded"}
        </span>
      </span>
      <span className="min-w-0 text-sm">
        <span className="block wrap-anywhere">{who(f)}</span>
        <span className="block wrap-anywhere text-[var(--muted)]">
          {flightLabel(f, names)}
          {f.mode ? ` · ${MODE_LABEL[f.mode as Mode] ?? f.mode}` : ""}
          {f.has_plan ? " · plan saved for replay" : ""}
        </span>
      </span>
      <span className="min-w-0 text-sm">
        <Where f={f} />
        <span className="block text-[var(--muted)]">
          {flightOutcomeLabel(f.outcome, f.abort_reason)}
        </span>
      </span>
      <span><Button onClick={() => onPlay(f)} title="Watch this flight again on the room map">Play back</Button></span>
    </li>
  );
}

export function AllFlights({ refreshKey, mode, onPlay }: {
  refreshKey: unknown;
  mode: Mode;
  onPlay: (f: FlightListItem) => void;
}) {
  // Kept while the window is open, not per visit: leaving for Control and
  // coming back must not reset them (lib/windowState.ts).
  const [allModes, setAllModes] = useWindowState("playback.allModes", false);
  const [person, setPerson] = useWindowState("playback.person", "");
  const [state, setState] = useState<Load<FlightList>>({ kind: "loading" });
  const names = useMissionNames();
  const filter = allModes ? undefined : mode;

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ready", data: await api.flights(filter) });
    } catch (e) {
      setState({ kind: "error", message: e instanceof AgentError ? e.message : "Could not load the flights." });
    }
  }, [filter]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const people = useMemo(() => {
    // The remembered person stays choosable even when this list has none of
    // their flights — a select whose value has no option shows a blank.
    const names = state.kind === "ready" ? state.data.flights.map(who) : [];
    return [...new Set(person ? [...names, person] : names)].sort((a, b) => a.localeCompare(b));
  }, [state, person]);
  const shown = state.kind === "ready" ? state.data.flights.filter((f) => !person || who(f) === person) : [];

  return (
    <Panel
      title={allModes ? "All flights" : `${MODE_LABEL[mode]} flights`}
      action={<Button onClick={() => void load()}>Refresh</Button>}
      bodyClassName="grid gap-3 px-4 py-3"
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Who flew it
          <select value={person} onChange={(e) => setPerson(e.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--foreground)]">
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="inline-flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={allModes} onChange={(e) => setAllModes(e.target.checked)}
                 className="h-5 w-5" />
          Both modes (Auto and Manual)
        </label>
      </div>

      {state.kind === "ready" && state.data.cloud === "signed_out" && (
        <Message tone="warning" text="Signed out: only this computer's flights are listed. Sign in to see everyone's flights from Supabase." />
      )}
      {state.kind === "ready" && state.data.cloud === "error" && (
        <div className="grid gap-2">
          {/* cloud_error is the agent's plain reason (cloud.operator_words). */}
          <Message tone="warning" text={`Only this computer's flights are listed: ${state.data.cloud_error?.trim() || "Supabase could not be reached"}.`} />
          <div><Button onClick={() => void load()}>Try again</Button></div>
        </div>
      )}

      <LoadState
        state={state}
        reload={() => void load()}
        loadingLabel="Loading the flights…"
        empty={state.kind === "ready" && shown.length === 0}
        emptyText={<p>{person ? `No flights by ${person}` : "No flights yet"}{allModes ? "." : ` in ${MODE_LABEL[mode]}. Tick Both modes to see the rest.`}</p>}
      >
        {() => (
          <div className="@container -mx-4">
            <ul className="divide-y divide-[var(--border)]" aria-label="Flights, newest first">
              {shown.map((f) => <FlightRow key={f.id} f={f} onPlay={onPlay} names={names} />)}
            </ul>
          </div>
        )}
      </LoadState>
    </Panel>
  );
}
