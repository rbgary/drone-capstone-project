// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The mission report: every result of one flight together —
// the drone's readings, what the photos showed, and the overall fault verdict. Temperatures
// follow the operator's °C/°F choice (lib/tempUnit.ts), as the chart below does.

/**
 * The top of a flight's Report tab (FlightPage.tsx).
 *
 *   progress   Flown · Readings checked · Photos read n of N · Verdict
 *   verdict    the whole flight's answer (flight_health.py, POST /health/flights/{id}/run)
 *   checks     the five things the verdict looks at (pipeline/health.py SOURCES),
 *              each saying whether it came from the drone or from a photo
 *   points     each inspection point: its temperature, pressure and verdict
 *   chart      temperature and pressure over the flight, what was found shaded
 *
 * The photos themselves and the findings in full stay in the panels below it.
 *
 * Everything here is read from what the agent already serves; the verdict is
 * asked for again whenever the readings or the photos change. It still shows
 * when Supabase cannot keep it (flight_health not migrated yet): `stored`
 * false says so in one muted line.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AgentError, api, type FlightHealth, type FlightHealthOutcome, type FlightPlayback, type FlightResult,
  type GaugeBatch, type GaugePhoto, type HealthEvidence, type HealthSource, type Session,
} from "@/lib/agent";
import { Button, Message, Spinner, StatusDot, TONE_COLOR, TONE_ICON, type Tone } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { inProgress } from "@/pages/control/GaugePhotos";
import { TempPressureChart, type ChartMark } from "@/pages/sessions/TempPressure";
import { convertTemp, findingSentence, reasonIn, recordedUnit, tempSymbol, useTempUnit, type TempUnit } from "@/lib/tempUnit";

/** A flight's replay recording, read once per flight and shared with PointDetail. */
const recordings = new Map<string, Promise<FlightPlayback>>();
export function recordingOf(flightId: string): Promise<FlightPlayback> {
  const got = recordings.get(flightId) ?? api.playback(flightId);
  recordings.set(flightId, got);
  got.catch(() => recordings.delete(flightId));
  return got;
}

const VERDICT: Record<FlightHealth["state"], { tone: Tone; title: string }> = {
  fault: { tone: "critical", title: "Fault found" },
  suspect: { tone: "warning", title: "Something to check" },
  ok: { tone: "good", title: "No fault found" },
  insufficient_data: { tone: "idle", title: "Not enough to decide" },
};

const LEVEL: Record<HealthEvidence["level"], { tone: Tone; text: string }> = {
  critical: { tone: "critical", text: "Danger" },
  warning: { tone: "warning", text: "Check" },
  ok: { tone: "good", text: "OK" },
  missing: { tone: "idle", text: "No reading" },
};

const CHECKS: { source: HealthSource; name: string; from: "drone" | "photo" }[] = [
  { source: "temperature", name: "Temperature", from: "drone" },
  { source: "pressure", name: "Pressure", from: "drone" },
  { source: "pressure_gauge", name: "Pressure gauge", from: "photo" },
  { source: "system_gauge", name: "Status gauge", from: "photo" },
  { source: "lights", name: "Lights", from: "photo" },
];

const RANK: Record<HealthEvidence["level"], number> = { missing: 0, ok: 1, warning: 2, critical: 3 };

/** The worst band any read photo gave for one gauge. */
function worstGauge(photos: GaugePhoto[], pick: (p: GaugePhoto) => string | null): HealthEvidence["level"] {
  let worst: HealthEvidence["level"] = "missing";
  for (const p of photos) {
    const s = pick(p);
    const level = s === "danger" ? "critical" : s === "warning" ? "warning" : s === "ok" ? "ok" : "missing";
    if (RANK[level] > RANK[worst]) worst = level;
  }
  return worst;
}

function readPhotos(batches: GaugeBatch[]): GaugePhoto[] {
  return batches.flatMap((b) => b.photos.filter((p) => p.status === "done"));
}

export function MissionReport({ flightId, session }: { flightId: string; session: Session | null }) {
  const job = session?.processing?.jobs?.find((j) => j.flight_id === flightId && (j.kind ?? "flight") === "flight") ?? null;
  const jobState = job?.state ?? null;
  // Temperatures in the unit the operator chose (Settings, or any chart's key).
  const [shown] = useTempUnit();

  // ── the readings: the pipeline's result and the recording ──
  const [result, setResult] = useState<FlightResult | null | undefined>(undefined);
  useEffect(() => {
    if (jobState === "queued" || jobState === "running") return;
    let live = true;
    api.flightResult(flightId).then((r) => { if (live) setResult(r); }).catch(() => { if (live) setResult(null); });
    return () => { live = false; };
  }, [flightId, jobState]);

  const [recording, setRecording] = useState<FlightPlayback | null>(null);
  useEffect(() => {
    let live = true;
    recordingOf(flightId).then((d) => { if (live) setRecording(d); }).catch(() => { if (live) setRecording(null); });
    return () => { live = false; };
  }, [flightId]);

  // ── the photos: asked again every few seconds while any is being read ──
  const [batches, setBatches] = useState<GaugeBatch[] | null>(null);
  const loadBatches = useCallback(async () => {
    try { setBatches((await api.gaugeBatches(flightId)).batches); } catch { setBatches((b) => b ?? []); }
  }, [flightId]);
  useEffect(() => { void loadBatches(); }, [loadBatches]);
  const reading = (batches ?? []).some(inProgress);
  useEffect(() => {
    if (!reading) return;
    const timer = window.setInterval(() => void loadBatches(), 3000);
    return () => window.clearInterval(timer);
  }, [reading, loadBatches]);

  const total = (batches ?? []).reduce((n, b) => n + b.image_count, 0);
  const done = (batches ?? []).reduce((n, b) => n + b.done_count, 0);
  const photos = useMemo(() => readPhotos(batches ?? []), [batches]);

  // ── the verdict: asked for again whenever what it reads changes ──
  const [outcome, setOutcome] = useState<FlightHealthOutcome | null>(null);
  const [verdictError, setVerdictError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const ask = useCallback(async (force: boolean) => {
    setAsking(true);
    try {
      setOutcome(await api.runFlightHealth(flightId, force));
      setVerdictError(null);
    } catch (e) {
      setVerdictError(e instanceof AgentError ? e.message : "The verdict could not be worked out.");
    } finally {
      setAsking(false);
    }
  }, [flightId]);
  const inputsKey = `${result ? "r" : "-"}:${done}/${total}:${reading ? "reading" : "read"}`;
  useEffect(() => {
    if (result === undefined || batches === null || reading) return;
    void ask(false);
  }, [inputsKey, ask, result, batches, reading]);

  const health = outcome?.status === "computed" ? outcome.health : null;
  const findings = result?.result.findings ?? [];

  // ── the five checks: the verdict's own words when there is one, else what
  //    is known so far from the findings and the photos ──
  const checks = CHECKS.map((c) => {
    const ev = health?.evidence.find((e) => e.source === c.source);
    let level: HealthEvidence["level"];
    if (ev) level = ev.level;
    else if (c.from === "drone") {
      const mine = findings.filter((f) => f.signal === c.source);
      level = !result ? "missing" : mine.some((f) => f.severity === "critical") ? "critical"
        : mine.some((f) => f.severity === "warning") ? "warning" : "ok";
    } else if (c.source === "pressure_gauge") level = worstGauge(photos, (p) => p.state);
    else if (c.source === "system_gauge") level = worstGauge(photos, (p) => p.system_state);
    else level = worstGauge(photos, (p) => p.lights ?? null);
    return { ...c, level, reason: ev ? reasonIn(ev.reason, findings, shown) : null,
             value: valueOf(c.source, recording, photos, shown) };
  });

  const marks: ChartMark[] = findings
    .filter((f) => f.severity !== "info")
    .map((f) => ({ from: f.t_start_s, to: f.t_end_s, label: `${f.title}: ${findingSentence(f, shown)}`,
                   color: TONE_COLOR[f.severity === "critical" ? "critical" : "warning"] }));

  return (
    <div className="grid gap-4">
      <Progress readings={jobState === "queued" || jobState === "running" ? "running" : result ? "done" : result === null ? "none" : "running"}
                done={done} total={total} batches={batches} verdict={health ? "done" : asking ? "running" : "waiting"} />

      <Verdict outcome={outcome} error={verdictError} asking={asking}
               say={(r) => reasonIn(r, findings, shown)}
               reading={reading ? `the photos to finish being read (${done} of ${total} so far)` : null}
               onAsk={(force) => void ask(force)} />

      <section aria-label="The five checks" className="@container">
        <ul className="grid gap-3 @lg:grid-cols-3 @4xl:grid-cols-5">
          {checks.map((c) => <CheckTile key={c.source} {...c} />)}
        </ul>
      </section>

      <div className="@container">
        <div className="grid gap-4 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <PointsTable result={result} recording={recording} shown={shown} />
          {recording
            ? <TempPressureChart samples={recording.samples} unit={recording.temp_unit} marks={marks}
                                 note={marks.length ? "Shaded: where something was found · hover for what" : "Whole flight · shaded: holding at a point"} />
            : <div />}
        </div>
      </div>
    </div>
  );
}

function valueOf(source: HealthSource, rec: FlightPlayback | null, photos: GaugePhoto[], shown: TempUnit): string | null {
  const nums = (list: (number | null | undefined)[]) => list.filter((v): v is number => v != null && Number.isFinite(v));
  if (source === "temperature" && rec) {
    const from = recordedUnit(rec.temp_unit);
    const v = nums(rec.samples.map((s) => convertTemp(s.temp, from, shown)));
    return v.length ? `up to ${formatNumber(Math.max(...v), 1)} ${tempSymbol(shown)}` : null;
  }
  if (source === "pressure" && rec) {
    const v = nums(rec.samples.map((s) => s.pressure_hpa));
    return v.length ? `${formatNumber(Math.min(...v), 1)}–${formatNumber(Math.max(...v), 1)} hPa` : null;
  }
  if (source === "pressure_gauge") {
    const v = nums(photos.map((p) => p.kpa));
    return v.length ? `up to ${formatNumber(Math.max(...v), 1)} kPa` : null;
  }
  if (source === "system_gauge") {
    const v = nums(photos.map((p) => p.system_value));
    return v.length ? `up to ${formatNumber(Math.max(...v), 0)}` : null;
  }
  const lights = photos.map((p) => p.lights).filter(Boolean);
  if (!lights.length) return null;
  return lights.includes("danger") ? "a red light" : lights.includes("ok") ? "green" : "can't tell";
}

type Step = "done" | "running" | "waiting" | "none";

function Progress({ readings, done, total, batches, verdict }: {
  readings: Step; done: number; total: number; batches: GaugeBatch[] | null; verdict: Step;
}) {
  const photoStep: Step = batches === null ? "running" : total === 0 ? "none" : done >= total ? "done" : "running";
  const photoText = batches === null ? "Photos…" : total === 0 ? "No photos yet" : `Photos read ${done} of ${total}`;
  const steps: { text: string; step: Step }[] = [
    { text: "Flown", step: "done" },
    { text: readings === "none" ? "Readings not checked" : readings === "running" ? "Checking readings…" : "Readings checked", step: readings },
    { text: photoText, step: photoStep },
    { text: verdict === "done" ? "Verdict ready" : verdict === "running" ? "Working out the verdict…" : "Verdict waiting", step: verdict },
  ];
  const TONE: Record<Step, Tone> = { done: "good", running: "warning", waiting: "idle", none: "idle" };
  return (
    <ol aria-label="How far the report has got" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {steps.map((s, i) => (
        <li key={s.text} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden="true" className="text-[var(--muted)]">›</span>}
          <span className={s.step === "done" ? "font-medium" : "text-[var(--muted)]"}>
            <span aria-hidden="true" style={{ color: TONE_COLOR[TONE[s.step]] }}>{s.step === "done" ? "✓" : TONE_ICON[TONE[s.step]]}</span>{" "}
            {s.text}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Verdict({ outcome, error, asking, reading, onAsk, say }: {
  outcome: FlightHealthOutcome | null; error: string | null; asking: boolean;
  /** A reason in the operator's temperature unit. */
  say: (reason: string) => string;
  /** Photos still being read: the verdict is not asked for until they are. */
  reading: string | null;
  onAsk: (force: boolean) => void;
}) {
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        <Message tone="warning" text={error} />
        <Button onClick={() => onAsk(false)} disabled={asking}>Try again</Button>
      </div>
    );
  }
  const waitingFor = reading && !asking && outcome?.status !== "computed" ? [reading] : outcome?.status === "waiting" ? outcome.waiting_for : null;
  if (waitingFor) {
    return (
      <section aria-label="Verdict" className="grid gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        <p className="text-lg font-semibold">
          <StatusDot tone="idle">Verdict waiting</StatusDot>
        </p>
        <p className="text-sm">Waiting for {waitingFor.join(" and ")}.</p>
        <div>
          <Button onClick={() => onAsk(true)} disabled={asking}>Decide now with what's here</Button>
        </div>
      </section>
    );
  }
  if (!outcome) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
        <Spinner label="Working out the verdict…" />
      </div>
    );
  }
  const h = outcome.health;
  if (!h) return null;
  const v = VERDICT[h.state] ?? VERDICT.insufficient_data;
  return (
    <section aria-label="Verdict" className="grid gap-1.5 rounded-xl border-2 bg-[var(--surface)] px-5 py-4"
             style={{ borderColor: TONE_COLOR[v.tone] }}>
      <p className="text-xl font-semibold"><StatusDot tone={v.tone}>{v.title}</StatusDot></p>
      {h.reasons.length > 0 && (
        <ul className="grid gap-0.5 text-sm">
          {h.reasons.map((r) => { const t = say(r); return <li key={r}>{t.charAt(0).toUpperCase() + t.slice(1)}{t.endsWith(".") ? "" : "."}</li>; })}
        </ul>
      )}
      <p className="text-xs text-[var(--muted)]">
        From the drone's readings and {h.photo_count} {h.photo_count === 1 ? "photo" : "photos"}
        {outcome.stored === false ? " · not saved online yet, shown from this computer" : ""}
      </p>
    </section>
  );
}

function CheckTile({ name, from, level, reason, value }: {
  name: string; from: "drone" | "photo"; level: HealthEvidence["level"]; reason: string | null; value: string | null;
}) {
  const band = LEVEL[level];
  return (
    <li className="grid content-start gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
        style={{ borderTopColor: TONE_COLOR[band.tone], borderTopWidth: 3 }}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{name}</span>
        <span className="text-xs text-[var(--muted)]">{from === "drone" ? "From the drone" : "From photos"}</span>
      </span>
      <span className="text-base font-semibold"><StatusDot tone={band.tone}>{band.text}</StatusDot></span>
      {value && <span className="mono text-sm">{value}</span>}
      {reason && level !== "missing" && <span className="text-xs text-[var(--muted)]">{reason.charAt(0).toUpperCase() + reason.slice(1)}</span>}
    </li>
  );
}

const POINT_VERDICT: Record<string, { tone: Tone; text: string }> = {
  normal: { tone: "good", text: "Normal" },
  anomaly: { tone: "critical", text: "Anomaly" },
  insufficient_data: { tone: "idle", text: "Not enough data" },
};

function PointsTable({ result, recording, shown }: {
  result: FlightResult | null | undefined; recording: FlightPlayback | null; shown: TempUnit;
}) {
  const rows = useMemo(() => {
    const ids: string[] = [];
    for (const s of recording?.samples ?? []) if (s.point_id && !ids.includes(s.point_id)) ids.push(s.point_id);
    for (const p of result?.result.points ?? []) if (p.point_id !== "flight" && !ids.includes(p.point_id)) ids.push(p.point_id);
    const mean = (v: (number | null)[]) => {
      const n = v.filter((x): x is number => x != null && Number.isFinite(x));
      return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
    };
    return ids.map((id) => {
      const here = (recording?.samples ?? []).filter((s) => s.point_id === id);
      const from = recordedUnit(recording?.temp_unit);
      return { id, temp: mean(here.map((s) => convertTemp(s.temp, from, shown))), pressure: mean(here.map((s) => s.pressure_hpa)),
               verdict: result?.result.points.find((p) => p.point_id === id)?.verdict ?? null };
    });
  }, [result, recording, shown]);

  if (result === undefined && !recording) return <Spinner label="Loading the points…" />;
  if (rows.length === 0) {
    return <p className="text-sm text-[var(--muted)]">No readings were taken at an inspection point on this flight.</p>;
  }
  const unit = ` (${tempSymbol(shown)})`;
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Each inspection point's average readings and verdict</caption>
        <thead>
          <tr className="text-xs text-[var(--muted)]">
            <th scope="col" className="px-4 py-2.5 font-medium">Point</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Temperature{unit}</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Pressure (hPa)</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Verdict</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const v = r.verdict ? POINT_VERDICT[r.verdict] ?? { tone: "idle" as Tone, text: r.verdict } : null;
            return (
              <tr key={r.id} className="border-t border-[var(--border)]">
                <th scope="row" className="px-4 py-2 font-semibold">{r.id}</th>
                <td className="mono px-4 py-2">{formatNumber(r.temp, 1)}</td>
                <td className="mono px-4 py-2">{formatNumber(r.pressure, 1)}</td>
                <td className="px-4 py-2">{v ? <StatusDot tone={v.tone}>{v.text}</StatusDot> : <span className="text-[var(--muted)]">Not checked</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
