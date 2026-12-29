// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Results becomes Report: the mission report (MissionReport.tsx)
// on top, the photos and the findings by point below it.
// (Claude Opus 5.5, Anthropic, 2026). Open on the web ↗: this flight's dashboard page, beside Results and Replay.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 12: the flight's result in plain words (flightOutcomeLabel).
// Redesign v3 page 14: the subtitle names who flew it. Page 15: one header for both tabs;
// the Replay tab embeds the replay view without its own title.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New for redesign v3: one flight, opened from its session —
// Results (the processing result, gauge photos, each point's readings) and Replay.

/**
 * One flight, from a session on this computer.
 *
 *   Report    MissionReport.tsx on top — the verdict, the five checks, each
 *             point and the chart — then, below it, as before: FlightResults (DataPipeline.tsx) for this flight id — the same
 *             verdicts and findings the Data processing panel shows; the gauge
 *             photo batches filed under this flight (GET /gauge/batches?flight_id)
 *             with Upload more photos; and each inspection point's readings,
 *             from the replay recording, opened from the point's count
 *             (TempPressure.tsx OnePoint; PointReadings on the test page, which
 *             has no live session).
 *   Replay    FlightPlaybackView, as it was, with the temperature and pressure
 *             chart under the map.
 *
 * All read-only views of what the agent already serves. A flight processed on
 * another computer has no result here; FlightResults says so as it always has.
 */

import { useCallback, useEffect, useState } from "react";
import type { Run } from "@/App";
import { AgentError, api, type FlightPlayback, type FlightRecord, type GaugeBatch, type Session } from "@/lib/agent";
import { Button, Message, Panel, Segmented, Spinner, StatusDot } from "@/components/ui";
import { flightOutcomeLabel, formatDateTime, formatDuration } from "@/lib/format";
import { FlightResults } from "@/pages/control/DataPipeline";
import { openDashboard } from "@/lib/web";
import { BatchView, useBatch, useGaugeUpload } from "@/pages/control/GaugePhotos";
import { FlightPlaybackView } from "@/pages/sessions/Playback";
import { OnePoint, PointReadings } from "@/pages/sessions/TempPressure";
import { MissionReport, recordingOf } from "@/pages/flights/MissionReport";

type View = "report" | "replay";

export function FlightPage({ flight, title, sessionId, session, run, onBack, operator = null, startView = "report", startAt = 0 }: {
  /** Harness only: open on a tab, and the replay at a time. */
  startView?: View;
  startAt?: number;
  /** Who flew it — the session's operator (redesign v3 page 14). */
  operator?: string | null;
  flight: FlightRecord;
  title: string;
  sessionId: string;
  /** The live session, for the processing job's state; absent on the test page. */
  session: Session | null;
  run: Run | null;
  onBack: () => void;
}) {
  const [view, setView] = useState<View>(startView);
  const tabs = (
    <Segmented label="This flight" value={view} onChange={setView}
               options={[{ key: "report", label: "Report" }, { key: "replay", label: "Replay" }]} />
  );
  return (
    <div className="grid gap-4">
      <div>
        <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]">
          ← Back to the session
        </button>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="wrap-anywhere text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
          <p className="text-sm text-[var(--muted)]">
            {formatDateTime(flight.started_at)}
            {operator ? ` · ${operator}` : ""}
            {flight.ended_at ? ` · ${formatDuration((Date.parse(flight.ended_at) - Date.parse(flight.started_at)) / 1000)}` : ""}
          </p>
        </div>
        <StatusDot tone={flight.abort_reason ? "warning" : "good"}>
          {flightOutcomeLabel(flight.outcome, flight.abort_reason)}
        </StatusDot>
      </div>
      {/* The tabs, and this flight's page on the web — the page to share
          (2026-12-05). A flight still uploading appears there once it is sent. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {tabs}
        <Button onClick={() => void openDashboard(`/app/flights/${flight.id}`)}
                title="Opens this flight's page in your browser, to look at with others or share. A flight still uploading appears there once it is sent.">
          Open on the web <span aria-hidden="true">↗</span>
        </Button>
      </div>
      {/* One header for both tabs (redesign v3 page 15): Replay is the same
          page, its replay view embedded without a title of its own. */}
      {view === "replay" ? (
        <FlightPlaybackView flightId={flight.id} title={title} onBack={onBack} embedded startAt={startAt} />
      ) : (
      <div className="@container grid gap-4">
        <MissionReport flightId={flight.id} session={session} />
        <div className="grid gap-4 @3xl:grid-cols-2">
          <Panel title="Gauge photos">
            <FlightPhotos flightId={flight.id} sessionId={sessionId} label={title} />
          </Panel>
          <Panel title="Sensor findings by point">
            {/* Each point's count opens its own readings, from the replay
                recording (point_id is on every sample). */}
            {session && run
              ? <div className="grid gap-3"><FlightResults session={session} run={run} flightId={flight.id}
                                                           pointDetail={(id) => <PointDetail flightId={flight.id} pointId={id} />} /></div>
              : <FlightPointReadings flightId={flight.id} />}
          </Panel>
        </div>
      </div>
      )}
    </div>
  );
}

function FlightPhotos({ flightId, sessionId, label }: { flightId: string; sessionId: string; label: string }) {
  const [batches, setBatches] = useState<GaugeBatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setBatches((await api.gaugeBatches(flightId)).batches);
      setError(null);
    } catch (e) {
      setError(e instanceof AgentError ? e.message : "The photos for this flight could not be read.");
    }
  }, [flightId]);
  useEffect(() => { void load(); }, [load]);
  const more = useGaugeUpload({ flightId, sessionId, label, onReleased: () => void load() });

  return (
    <div className="grid gap-3">
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <Message tone="critical" text={error} />
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      )}
      {batches === null && !error && <Spinner label="Loading the photos…" />}
      {batches?.length === 0 && <p className="text-sm text-[var(--muted)]">No photos for this flight yet.</p>}
      {batches?.map((b) => <LiveBatch key={b.id} batch={b} />)}
      <div>{more.button("Upload more photos", "secondary")}</div>
      {more.status}
    </div>
  );
}

function LiveBatch({ batch }: { batch: GaugeBatch }) {
  const live = useBatch(batch);
  return live ? <BatchView batch={live} compact /> : null;
}

function FlightPointReadings({ flightId }: { flightId: string }) {
  const [data, setData] = useState<FlightPlayback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setData(await api.playback(flightId));
      setError(null);
    } catch (e) {
      setError(e instanceof AgentError ? e.message : "This flight's recording could not be read.");
    }
  }, [flightId]);
  useEffect(() => { void load(); }, [load]);
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Message tone="critical" text={error} />
        <Button onClick={() => void load()}>Try again</Button>
      </div>
    );
  }
  if (!data) return <Spinner label="Loading the readings…" />;
  return <PointReadings samples={data.samples} unit={data.temp_unit} />;
}

/** One point's readings, read once per flight from the replay recording. */
function PointDetail({ flightId, pointId }: { flightId: string; pointId: string }) {
  const [data, setData] = useState<FlightPlayback | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    recordingOf(flightId).then((d) => { if (live) setData(d); })
       .catch((e) => { if (live) setError(e instanceof AgentError ? e.message : "This flight's recording could not be read."); });
    return () => { live = false; };
  }, [flightId]);
  if (error) return <Message tone="critical" text={error} />;
  if (!data) return <Spinner label="Loading the readings…" />;
  return <OnePoint list={data.samples.filter((s) => s.point_id === pointId)} unit={data.temp_unit} />;
}
