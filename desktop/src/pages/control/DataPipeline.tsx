// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The DPP switch is removed: every flight is processed once it lands.
// A finding and a point's reasons are said in the window's temperature unit.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 14: the not-yet-available verdicts in plain words; the Processed time in the normal font.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

/**
 * The data pipeline's result: the last flight's on Fly, and a chosen flight's on
 * its own page (FlightPage.tsx).
 *
 * EVERY FLIGHT IS PROCESSED once it lands. The DPP switch that could turn this
 * off (Settings, before that the top of Control) was removed on 2026-12-05 at
 * the owner's request; the agent processes by default (Session.processing_on).
 *
 * THE RESULT has the four states of every async surface here, plus the two
 * the pipeline adds: being processed (queued, running), failed with the
 * pipeline's own words and a way to run it again, not processed (a flight
 * recorded while the old DPP switch was off) with a way to process it now, and the verdicts — one per inspection point,
 * or one for a Manual flight ("flight") — then the FINDINGS: each stretch of
 * the flight whose temperature or pressure departed from what was expected,
 * worst first, in the pipeline's own words (features/pipeline/
 * data-pipeline.md). A version 1 result (before 2026-10-09) has none, and
 * one from before the classifier existed reads "no classifier yet" — the panel
 * says so.
 */

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { announceFindings } from "@/lib/os-notify";
import type { Run } from "@/App";
import { api, AgentError, type FlightResult, type PipelineFinding, type ProcessingJob, type Session } from "@/lib/agent";
import { formatTime } from "@/lib/format";
import { findingNote, findingSentence, reasonIn, useTempUnit } from "@/lib/tempUnit";
import { Button, Message, Panel, Spinner, StatusDot, type Tone } from "@/components/ui";

/** Which flight to show: the session's most recent flight to land, with its
 *  job if it has one; else the most recent job (a flight processed by hand). */
function lastFlight(session: Session): { id: string; job: ProcessingJob | null } | null {
  // Flight jobs only: a session's own job is not a flight's result.
  const jobs = (session.processing?.jobs ?? []).filter((j) => (j.kind ?? "flight") === "flight");
  const landed = session.processing?.last_flight_id ?? null;
  if (landed) return { id: landed, job: jobs.find((j) => j.flight_id === landed) ?? null };
  return jobs[0] ? { id: jobs[0].flight_id, job: jobs[0] } : null;
}

const SEVERITY: Record<PipelineFinding["severity"], { tone: Tone; text: string; rank: number }> = {
  critical: { tone: "critical", text: "Critical", rank: 2 },
  warning: { tone: "warning", text: "Warning", rank: 1 },
  info: { tone: "idle", text: "Slight", rank: 0 },
};

const VERDICT: Record<string, { tone: Tone; text: string }> = {
  normal: { tone: "good", text: "Normal" },
  anomaly: { tone: "critical", text: "Anomaly" },
  insufficient_data: { tone: "idle", text: "Insufficient data" },
};

export function FlightResults({ session, run, flightId, pointDetail }: {
  session: Session; run: Run; flightId?: string;
  /** Redesign v3, the flight page: a point's own readings, opened from its count. */
  pointDetail?: (pointId: string) => ReactNode;
}) {
  const [openPoint, setOpenPoint] = useState<string | null>(null);
  // A finding's temperatures in the window's unit (lib/tempUnit.ts).
  const [unit] = useTempUnit();
  const found = flightId ? { id: flightId, job: session.processing?.jobs?.find((j) => j.flight_id === flightId && (j.kind ?? "flight") === "flight") ?? null } : lastFlight(session);
  const [result, setResult] = useState<FlightResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const id = found?.id ?? null;
  const state = found?.job?.state ?? null;
  // A job seen queued or running, then done, finished while the app was open:
  // its findings are announced to the OS once (lib/os-notify.ts).
  const seenRunning = useRef<string | null>(null);
  const announce = useRef<string | null>(null);
  useEffect(() => {
    if (id && (state === "queued" || state === "running")) seenRunning.current = id;
    if (id && state === "done" && seenRunning.current === id) {
      announce.current = id;
      seenRunning.current = null;
    }
  }, [id, state]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const loaded = await api.flightResult(id);
      setResult(loaded);
      if (announce.current === id) {
        announce.current = null;
        void announceFindings(id, loaded.result.findings ?? []);
      }
    } catch (e) {
      setResult(null);
      setError(e instanceof AgentError ? e.message : "The result could not be read.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Read the result when the flight changes and whenever its job finishes.
  useEffect(() => { if (id && (state === "done" || state === null)) void load(); }, [id, state, load]);

  if (!found) {
    return (
      <p className="text-xs text-[var(--muted)]">
        No flight yet this session. Each flight is processed when it lands and its verdicts appear here.
      </p>
    );
  }

  const processNow = (
    <Button onClick={() => void run(() => api.processFlight(found.id), "Process this flight")}>
      {state === "failed" || result ? "Process again" : "Process this flight"}
    </Button>
  );

  if (state === "queued" || state === "running") {
    return <Spinner label={state === "queued" ? "Waiting to be processed…" : "Processing this flight…"} />;
  }
  if (state === "failed") {
    return (
      <div className="grid gap-2">
        <Message tone="critical" text={`Processing failed: ${found.job?.error ?? "no reason was given."}`} />
        <div>{processNow}</div>
      </div>
    );
  }
  if (loading && !result) return <Spinner label="Reading the result…" />;
  if (!result) {
    return (
      <div className="grid gap-2">
        <p className="text-xs">{error ?? "This flight has not been processed."}</p>
        <div className="flex flex-wrap gap-2">
          {processNow}
          <Button onClick={() => void load()}>Check again</Button>
        </div>
      </div>
    );
  }

  const r = result.result;
  const placeholder = r.points.every((p) => p.verdict === "insufficient_data"
    && p.reasons.some((why) => why.includes("no classifier yet")));
  return (
    <div className="grid gap-2">
      <p className="text-xs text-[var(--muted)]">
        Processed {formatTime(r.created_at)}
      </p>
      {placeholder && (
        // Not the team's word "classifier" (redesign v3 page 14): what it means
        // for the operator, and that the readings are not lost.
        <Message tone="idle" text="Automatic verdicts aren’t available yet, so every point shows “insufficient data”. The readings themselves are recorded." />
      )}
      <ul className="grid gap-1.5">
        {r.points.map((p) => {
          const v = VERDICT[p.verdict] ?? { tone: "idle" as Tone, text: p.verdict };
          const counts = r.summary[p.point_id];
          return (
            <li key={p.point_id} className="grid gap-0.5 border-l-2 border-[var(--border)] pl-2 text-xs">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="mono font-semibold">{p.point_id === "flight" ? "The whole flight" : p.point_id}</span>
                <StatusDot tone={v.tone}>{v.text}</StatusDot>
              </span>
              <span className="text-[var(--muted)]">
                {pointDetail ? (
                  <button type="button" aria-expanded={openPoint === p.point_id}
                          onClick={() => setOpenPoint(openPoint === p.point_id ? null : p.point_id)}
                          className="font-medium text-[var(--primary)]">
                    {counts?.readings ?? 0} readings {openPoint === p.point_id ? "⌄" : "›"}
                  </button>
                ) : `${counts?.readings ?? 0} readings`}
                {p.reasons.length && !placeholder
                  ? ` — ${p.reasons.map((why) => reasonIn(why, r.findings ?? [], unit)).join("; ")}` : ""}
              </span>
              {pointDetail && openPoint === p.point_id && <div className="pt-1.5">{pointDetail(p.point_id)}</div>}
            </li>
          );
        })}
      </ul>
      {r.findings && (
        <div className="grid gap-1.5 border-t border-[var(--border)] pt-2">
          <p className="text-xs font-semibold">
            {r.findings.length === 0 ? "No findings — nothing departed from what was expected." : `Findings (${r.findings.length})`}
          </p>
          {r.findings.length > 0 && (
            <ul className="grid gap-1.5">
              {[...r.findings].sort((a, b) => SEVERITY[b.severity].rank - SEVERITY[a.severity].rank || a.t_start_s - b.t_start_s).map((f) => (
                <li key={f.id} className="grid gap-0.5 border-l-2 border-[var(--border)] pl-2 text-xs">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{f.title}</span>
                    <StatusDot tone={SEVERITY[f.severity].tone}>{SEVERITY[f.severity].text}</StatusDot>
                  </span>
                  <span>{findingSentence(f, unit)}</span>
                  {findingNote(f, unit) && <span className="text-[var(--muted)]">{findingNote(f, unit)}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {r.failures.length > 0 && (
        <ul className="grid gap-1">
          {r.failures.map((f, i) => (
            <li key={i} className="text-xs"><StatusDot tone="warning">{`${f.point_id} · ${f.stage}: ${f.reason}`}</StatusDot></li>
          ))}
        </ul>
      )}
      <div>{processNow}</div>
    </div>
  );
}

/** The last flight's result, as one panel. */
export function DataPipelinePanel({ session, run }: { session: Session; run: Run }) {
  return (
    <Panel title="Data processing · last flight" bodyClassName="grid gap-3 px-4 py-3">
      <FlightResults session={session} run={run} />
    </Panel>
  );
}
