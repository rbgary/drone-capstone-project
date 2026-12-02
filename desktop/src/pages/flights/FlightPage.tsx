// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New for redesign v3: one flight, opened from its session —
// Results (the processing result, gauge photos, each point's readings) and Replay.

/**
 * One flight, from a session on this computer.
 *
 *   Results   FlightResults (DataPipeline.tsx) for this flight id — the same
 *             verdicts and findings the Data processing panel shows; the gauge
 *             photo batches filed under this flight (GET /gauge/batches?flight_id)
 *             with Upload more photos; and each inspection point's readings,
 *             from the replay recording (TempPressure.tsx PointReadings).
 *   Replay    FlightPlaybackView, as it was, with the temperature and pressure
 *             chart under the map.
 *
 * All read-only views of what the agent already serves. A flight processed on
 * another computer has no result here; FlightResults says so as it always has.
 */

import { useCallback, useEffect, useState } from "react";
import type { Run } from "@/App";
import { AgentError, api, type FlightPlayback, type FlightRecord, type GaugeBatch, type Session } from "@/lib/agent";
import { Button, Message, Panel, Segmented, Spinner } from "@/components/ui";
import { FlightResults } from "@/pages/control/DataPipeline";
import { BatchView, useBatch, useGaugeUpload } from "@/pages/control/GaugePhotos";
import { FlightPlaybackView } from "@/pages/sessions/Playback";
import { PointReadings } from "@/pages/sessions/TempPressure";

type View = "results" | "replay";

export function FlightPage({ flight, title, sessionId, session, run, onBack }: {
  flight: FlightRecord;
  title: string;
  sessionId: string;
  /** The live session, for the processing job's state; absent on the test page. */
  session: Session | null;
  run: Run | null;
  onBack: () => void;
}) {
  const [view, setView] = useState<View>("results");
  const tabs = (
    <Segmented label="This flight" value={view} onChange={setView}
               options={[{ key: "results", label: "Results" }, { key: "replay", label: "Replay" }]} />
  );
  if (view === "replay") {
    return (
      <div className="grid gap-4">
        {tabs}
        <FlightPlaybackView flightId={flight.id} title={title} onBack={onBack} />
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <div>
        <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]">
          ← Back to the session
        </button>
      </div>
      <h1 className="wrap-anywhere text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
      {tabs}
      <div className="@container">
        <div className="grid gap-4 @3xl:grid-cols-2">
          <Panel title="Gauge photos">
            <FlightPhotos flightId={flight.id} sessionId={sessionId} label={title} />
          </Panel>
          <div className="grid content-start gap-4">
            <Panel title="Sensor findings by point">
              {session && run
                ? <div className="grid gap-3"><FlightResults session={session} run={run} flightId={flight.id} /></div>
                : <p className="text-sm text-[var(--muted)]">Open DroneDeck with the agent running to see this flight's results.</p>}
            </Panel>
            <Panel title="Readings at each point">
              <FlightPointReadings flightId={flight.id} />
            </Panel>
          </div>
        </div>
      </div>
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
  return live ? <BatchView batch={live} /> : null;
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
