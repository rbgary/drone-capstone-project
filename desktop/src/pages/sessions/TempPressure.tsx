// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The chart can shade what the pipeline found (the mission report).
// (Claude Opus 5.5, Anthropic, 2026). Temperature shown in the chosen unit, with a °C/°F toggle in each chart's key.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New for redesign v3: one flight's temperature and pressure,
// as a chart under the replay map and as each inspection point's readings, from the recording
// the replay already loads.

/**
 * A flight's temperature and pressure, two ways.
 *
 * Both read `FlightPlayback.samples` — the recording the replay already loads
 * (GET /history/flights/{id}/playback). Every sample carries the corrected
 * temperature, the pressure and the inspection point it was taken at
 * (point_id), so nothing new is asked of the agent:
 *
 *   TempPressureChart   the whole flight, the time at each point shaded, the
 *                       replay's position marked. Under the replay map, and
 *                       in the mission report.
 *   PointReadings       each point's readings — count, range, a small chart
 *                       and the table — opened one at a time. OnePoint is one
 *                       of them, which the flight's Report opens from a point's
 *                       count.
 *
 * Temperature is RECORDED in the flight's own unit (temp_unit) and SHOWN in the
 * chosen one (lib/tempUnit.ts), with a °C/°F toggle in each chart's key
 * (2026-12-05). Until then the key read "(F)" or "(C)", the raw letter.
 */

import { useMemo, useState } from "react";
import type { PlaybackSample } from "@/lib/agent";
import { formatNumber } from "@/lib/format";
import { convertTemp, recordedUnit, tempSymbol, useTempUnit } from "@/lib/tempUnit";
import { TempUnitToggle } from "@/components/TempUnit";

/** The samples with temp in the chosen unit — the one place this file converts. */
function useShownSamples(samples: PlaybackSample[], unit: string | null): PlaybackSample[] {
  const [shown] = useTempUnit();
  return useMemo(() => {
    const from = recordedUnit(unit);
    return from === shown ? samples : samples.map((s) => ({ ...s, temp: convertTemp(s.temp, from, shown) }));
  }, [samples, unit, shown]);
}

type Band = { point: string; from: number; to: number };
/** A stretch of the flight the pipeline found something in, shaded in its colour. */
export type ChartMark = { from: number; to: number; color: string; label: string };

/** Runs of samples taken at the same point, in flight order. */
function bands(samples: PlaybackSample[]): Band[] {
  const out: Band[] = [];
  for (const s of samples) {
    if (!s.point_id) continue;
    const last = out[out.length - 1];
    if (last && last.point === s.point_id) last.to = s.t_s;
    else out.push({ point: s.point_id, from: s.t_s, to: s.t_s });
  }
  return out;
}

function path(values: { t: number; v: number }[], t0: number, t1: number, w: number, h: number, pad: number): string {
  if (values.length < 2) return "";
  const lo = Math.min(...values.map((p) => p.v)), hi = Math.max(...values.map((p) => p.v));
  const span = hi - lo || 1;
  return values.map((p, i) =>
    `${i ? "L" : "M"}${(((p.t - t0) / (t1 - t0 || 1)) * w).toFixed(1)} ${(pad + (1 - (p.v - lo) / span) * (h - 2 * pad)).toFixed(1)}`).join("");
}

function series(samples: PlaybackSample[], pick: (s: PlaybackSample) => number | null) {
  const out: { t: number; v: number }[] = [];
  for (const s of samples) {
    const v = pick(s);
    if (v != null && Number.isFinite(v)) out.push({ t: s.t_s, v });
  }
  return out;
}

function Lines({ samples, height, t, showBands, marks = [] }: {
  samples: PlaybackSample[]; height: number; t?: number; showBands: boolean; marks?: ChartMark[];
}) {
  const w = 1000;
  const t0 = samples[0]?.t_s ?? 0, t1 = samples[samples.length - 1]?.t_s ?? 1;
  const temp = series(samples, (s) => s.temp);
  const pres = series(samples, (s) => s.pressure_hpa);
  const x = (v: number) => ((v - t0) / (t1 - t0 || 1)) * w;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }}
         role="img" aria-label="Temperature and pressure over the flight">
      {showBands && bands(samples).map((b, i) => (
        <g key={i}>
          <rect x={x(b.from)} y={0} width={Math.max(2, x(b.to) - x(b.from))} height={height}
                fill="var(--primary)" fillOpacity={0.07} />
          <text x={x(b.from) + 4} y={12} fontSize={11} fill="var(--primary)">{b.point}</text>
        </g>
      ))}
      {marks.map((m, i) => (
        <rect key={`m${i}`} x={x(m.from)} y={0} width={Math.max(4, x(m.to) - x(m.from))} height={height}
              fill={m.color} fillOpacity={0.18}>
          <title>{m.label}</title>
        </rect>
      ))}
      <path d={path(temp, t0, t1, w, height, 16)} fill="none" stroke="var(--series-2)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <path d={path(pres, t0, t1, w, height, 16)} fill="none" stroke="var(--series-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {t != null && (
        <line x1={x(t)} x2={x(t)} y1={0} y2={height} stroke="var(--foreground)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}

function Key() {
  const [shown] = useTempUnit();
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
      <span style={{ color: "var(--series-2)" }}>— Temperature ({tempSymbol(shown)})</span>
      <span style={{ color: "var(--series-1)" }}>— Pressure (hPa)</span>
      <TempUnitToggle />
    </span>
  );
}

/** Under the replay map: the whole flight, the replay's position marked. */
export function TempPressureChart({ samples: recorded, t, unit, marks, note }: {
  samples: PlaybackSample[]; t?: number; unit: string | null;
  /** The mission report: what was found, shaded. */
  marks?: ChartMark[];
  note?: string;
}) {
  const samples = useShownSamples(recorded, unit);
  const has = samples.some((s) => s.temp != null || s.pressure_hpa != null);
  if (!has) return null;
  return (
    <section aria-label="Temperature and pressure" className="grid gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Key />
        <span className="text-xs text-[var(--muted)]">{note ?? "Whole flight · shaded: holding at a point"}</span>
      </div>
      <Lines samples={samples} height={marks ? 140 : 96} t={t} showBands marks={marks} />
    </section>
  );
}

/** Each inspection point's readings, opened one at a time — for a flight's Report
 *  with no live session (FlightPage.tsx, the test page). */
export function PointReadings({ samples: recorded, unit }: { samples: PlaybackSample[]; unit: string | null }) {
  const samples = useShownSamples(recorded, unit);
  const [shown] = useTempUnit();
  const byPoint = useMemo(() => {
    const map = new Map<string, PlaybackSample[]>();
    for (const s of samples) {
      if (!s.point_id) continue;
      const list = map.get(s.point_id) ?? [];
      list.push(s);
      map.set(s.point_id, list);
    }
    return [...map.entries()];
  }, [samples]);
  const [open, setOpen] = useState<string | null>(null);

  if (byPoint.length === 0) {
    return <p className="text-sm text-[var(--muted)]">No readings were taken at an inspection point on this flight.</p>;
  }
  const range = (list: PlaybackSample[], pick: (s: PlaybackSample) => number | null, digits: number) => {
    const v = list.map(pick).filter((x): x is number => x != null);
    return v.length ? `${formatNumber(Math.min(...v), digits)}–${formatNumber(Math.max(...v), digits)}` : "—";
  };
  return (
    <ul className="divide-y divide-[var(--border)]">
      {byPoint.map(([point, list]) => {
        const isOpen = open === point;
        return (
          <li key={point} className="py-2.5">
            <button type="button" aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : point)}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-left text-sm">
              <span className="w-10 font-semibold">{point}</span>
              <span className="font-medium text-[var(--primary)]">{list.length} readings {isOpen ? "⌄" : "›"}</span>
              <span className="ml-auto text-xs text-[var(--muted)]">
                {range(list, (s) => s.temp, 1)} {tempSymbol(shown)} · {range(list, (s) => s.pressure_hpa, 1)} hPa
              </span>
            </button>
            {/* Already in the chosen unit: said so, not converted twice. */}
            {isOpen && <div className="mt-2"><OnePoint list={list} unit={shown} /></div>}
          </li>
        );
      })}
    </ul>
  );
}

/** One point's readings — a small chart and the table (the flight page opens it
 *  from the point's reading count in Report). */
export function OnePoint({ list: recorded, unit }: { list: PlaybackSample[]; unit: string | null }) {
  const list = useShownSamples(recorded, unit);
  const [shown] = useTempUnit();
  const [all, setAll] = useState(false);
  if (list.length === 0) return <p className="text-xs text-[var(--muted)]">No readings were recorded at this point.</p>;
  const rows = all ? list : list.slice(0, 8);
  return (
    <div className="grid gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
      <Key />
      <Lines samples={list} height={64} showBands={false} />
      <div className="overflow-x-auto">
        <table className="mono w-full text-xs">
          <thead className="text-left text-[var(--muted)]">
            <tr><th className="py-1 font-medium">Time</th><th className="font-medium">Temperature</th><th className="font-medium">Pressure</th></tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.t_s}>
                <td className="py-0.5">{formatNumber(s.t_s, 1)} s</td>
                <td>{s.temp == null ? "—" : `${formatNumber(s.temp, 2)} ${tempSymbol(shown)}`}</td>
                <td>{s.pressure_hpa == null ? "—" : `${formatNumber(s.pressure_hpa, 2)} hPa`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > rows.length && (
        <button type="button" onClick={() => setAll(true)} className="justify-self-start text-xs font-medium text-[var(--primary)]">
          Show all {list.length}
        </button>
      )}
    </div>
  );
}
