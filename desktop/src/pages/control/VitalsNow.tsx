// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The raw temperature is shown in the chosen unit, °C or °F.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: a 10-second trace beside each reading, and x, y.

/**
 * The six numbers worth glancing at while flying.
 *
 * IT LIVES IN THE STRIP AT THE TOP, not in the console, and that is the point:
 * inside the Vitals tab these disappeared the moment the operator looked at the
 * camera or the scene. A battery reading that hides behind a tab is not a
 * battery reading. Up here they are on screen whatever the console is showing,
 * beside the keys they belong with.
 *
 * Moving them out also gave the command log its height back — it was sharing
 * the console with this grid, the tail and the attitude indicator.
 *
 * The rules come from ui.tsx unchanged: the label is muted, THE FIGURE NEVER
 * IS, a missing value says so rather than rendering blank or zero, and a tone
 * ships as icon + words.
 */

import type { History } from "@/App";
import type { Session, Telemetry } from "@/lib/agent";
import { formatNumber } from "@/lib/format";
import { convertSpan, convertTemp, tempSymbol, useTempUnit } from "@/lib/tempUnit";
import { StatusDot, type Tone } from "@/components/ui";
import { channelOf, useStationsHeard, type StationsHeard } from "@/lib/stationsHeard";

const read = (telemetry: Telemetry | null, name: string): number | null =>
  telemetry?.values[name] ?? null;

/** Position uncertainty in cm — the worst of the two horizontal variances. */
function uncertaintyCm(values: Record<string, number>): number | null {
  const worst = Math.max(values["kalman.varPX"] ?? 0, values["kalman.varPY"] ?? 0);
  return worst ? Math.sqrt(worst) * 100 : null;
}

/** The last 10 s of one reading, from the window's own 60 s buffer (App.tsx history). */
const TRACE_SAMPLES = 100;
function trace(history: History | undefined, pick: (f: History[number]) => number | null): number[] {
  if (!history) return [];
  const out: number[] = [];
  for (const f of history.slice(-TRACE_SAMPLES)) {
    const v = pick(f);
    if (v != null && Number.isFinite(v)) out.push(v);
  }
  return out;
}

/**
 * A 10-second trace beside a reading (redesign v3). Steady is flat; a reading
 * that will not settle — the base stations not locking — shows as a wobble the
 * team already watches the numbers for. Scaled to its own range, with a floor so
 * sensor noise on a steady value stays a flat line, not a mountain.
 */
function Trace({ values, floor, tone }: { values: number[]; floor: number; tone?: Tone }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = Math.max(hi - lo, floor);
  const mid = (hi + lo) / 2;
  const w = 56, h = 18;
  const d = values.map((v, i) =>
    `${i ? "L" : "M"}${((i / (values.length - 1)) * w).toFixed(1)} ${(h / 2 - ((v - mid) / span) * (h - 2)).toFixed(1)}`).join("");
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="ml-auto h-4 w-10 min-w-0 shrink">
      <path d={d} fill="none" strokeWidth={1.5}
            stroke={tone === "warning" || tone === "critical" ? "var(--status-warning)" : "var(--primary)"} />
    </svg>
  );
}

export function VitalsNow({ telemetry, session, history }: {
  telemetry: Telemetry | null;
  session: Session | null;
  /** For the 10-second traces; without it the numbers show alone. */
  history?: History;
}) {
  const vbat = read(telemetry, "pm.vbat") ?? session?.drone?.battery_v ?? null;
  const varCm = telemetry ? uncertaintyCm(telemetry.values) : null;
  const canfly = read(telemetry, "sys.canfly");
  const stations = useStationsHeard(telemetry);
  const battery = telemetry?.battery ?? null;
  // The sensor reports °C; shown in the window's unit (lib/tempUnit.ts).
  const [unit] = useTempUnit();

  return (
    // Tiles (redesign v3): two columns, a hairline between them.
    <div className="grid shrink-0 grid-cols-2 gap-px overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--border)] text-[15px] [&>*]:bg-[var(--surface)] [&>*]:px-3 [&>*]:py-2.5">
      <Vital
        label={battery?.percent != null ? `Battery · ${battery.percent}%` : "Battery"}
        value={vbat} unit="V" digits={2}
        tone={vbat == null ? undefined
          : battery?.low || vbat < 3.3 ? "critical" : vbat < 3.75 ? "warning" : "good"}
        trace={trace(history, (f) => f.values["pm.vbat"] ?? null)} floor={0.05}
      />
      <Vital label="Height" value={telemetry?.height_m ?? null} unit="m" digits={2}
             trace={trace(history, (f) => f.height_m)} floor={0.05} />
      <Vital
        label="Uncertainty" value={varCm} unit="cm" digits={1}
        tone={varCm == null ? undefined : varCm < 5 ? "good" : "warning"}
        trace={trace(history, (f) => uncertaintyCm(f.values))} floor={1}
      />
      <Vital label="Thrust" value={read(telemetry, "stabilizer.thrust")} unit="" digits={0}
             trace={trace(history, (f) => f.values["stabilizer.thrust"] ?? null)} floor={500} />
      <Vital label="Temp, raw" value={convertTemp(read(telemetry, "baro.temp"), "C", unit)} unit={tempSymbol(unit)} digits={1}
             trace={trace(history, (f) => convertTemp(f.values["baro.temp"], "C", unit))} floor={convertSpan(0.2, unit)} />
      <XY telemetry={telemetry} history={history} />
      {/* The drone's own verdict, never a voltage threshold guessed here. */}
      <div className="min-w-0">
        <p className="text-xs text-[var(--muted)]">Can arm</p>
        <p className="mt-0.5 font-semibold">
          {canfly == null ? (
            <span className="text-[var(--muted)]">—</span>
          ) : (
            <StatusDot tone={canfly ? "good" : "critical"}>{canfly ? "Yes" : "No"}</StatusDot>
          )}
        </p>
      </div>
      <StationsVital stations={stations} />
      {/* The agent's report, held for a few seconds so a sag under thrust is
          not a warning (sprint 3, task 19). It warns; it does not land. */}
      {battery?.low && (
        <p className="col-span-full font-semibold">
          <StatusDot tone="critical">
            {battery.motors_on
              ? `Battery under ${battery.flight_threshold_v.toFixed(2)} V under load`
              : `Battery under ${battery.threshold_percent}%`} — finish up and land soon.
          </StatusDot>
        </p>
      )}
    </div>
  );
}

/** Which base stations the drone hears now, by channel (stationsHeard.ts) —
 *  so "it flew on the barometer" is never a surprise after takeoff
 *  (2026-10-24: a manual flight heard none and nothing on screen said so). */
export function stationsWords(s: StationsHeard): { tone: Tone; text: string } {
  const named = s.heard.map(channelOf).join(" ");
  if (s.known.length === 0) {
    return s.light
      ? { tone: "warning", text: "Light, no station decoded" }
      : { tone: "critical", text: "None — no light on the deck" };
  }
  const count = `${s.heard.length} of ${s.known.length}`;
  // "0 of 2 heard" alone did not say which of two very different faults it
  // is (2026-10-24): no light at all, or light the drone cannot decode.
  if (s.heard.length === 0) {
    return { tone: "critical", text: s.light ? `${count} — light, not decoded` : `${count} — no light on the deck` };
  }
  return { tone: s.heard.length < s.known.length ? "warning" : "good", text: `${count} · ${named}` };
}

function StationsVital({ stations }: { stations: StationsHeard | null }) {
  const said = stations ? stationsWords(stations) : null;
  return (
    <div className="min-w-0">
      <p className="text-xs text-[var(--muted)]">Base stations</p>
      <p className="mt-0.5 font-semibold">
        {said ? <StatusDot tone={said.tone}>{said.text}</StatusDot> : <span className="text-[var(--muted)]">—</span>}
      </p>
    </div>
  );
}

function Vital({ label, value, unit, digits, tone, trace = [], floor = 0 }: {
  label: string;
  value: number | null;
  unit: string;
  digits: number;
  tone?: Tone;
  trace?: number[];
  floor?: number;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-0.5 flex items-center gap-2 whitespace-nowrap font-semibold tabular-nums">
        {value === null ? (
          <span className="text-[var(--muted)]">—</span>
        ) : tone ? (
          <StatusDot tone={tone}>{`${formatNumber(value, digits)}${unit && ` ${unit}`}`}</StatusDot>
        ) : (
          `${formatNumber(value, digits)}${unit && ` ${unit}`}`
        )}
        {value !== null && <Trace values={trace} floor={floor} tone={tone} />}
      </p>
    </div>
  );
}

/** Where the drone thinks it is, in room metres — the numbers the team watches settle. */
function XY({ telemetry, history }: { telemetry: Telemetry | null; history?: History }) {
  const x = read(telemetry, "stateEstimate.x"), y = read(telemetry, "stateEstimate.y");
  return (
    <div className="min-w-0">
      <p className="text-xs text-[var(--muted)]">x, y</p>
      <p className="mt-0.5 flex items-center gap-2 whitespace-nowrap font-semibold tabular-nums">
        {x === null || y === null
          ? <span className="text-[var(--muted)]">—</span>
          : `${formatNumber(x, 2)}, ${formatNumber(y, 2)} m`}
        {x !== null && <Trace values={trace(history, (f) => f.values["stateEstimate.x"] ?? null)} floor={0.05} />}
      </p>
    </div>
  );
}
