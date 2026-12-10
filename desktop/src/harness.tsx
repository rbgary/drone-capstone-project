// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Sample data only: the made-up operator is now operator@example.com /
// "Sample Operator" instead of a former team member's details. This preview page is not part of the installed app.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A fault verdict for the mission report (?verdict=waiting|ok).
// (Claude Opus 5.5, Anthropic, 2026). DronePage takes its view from the sidebar; a Shell frame can highlight its page;
// a frame for Auto's ① with a ready session, where the Hover test can fly; ?unit=F, the Environment
// window, and the room temperature accepted and refused; ?findings=1 adds findings to the result;
// a signed-out frame (Sign in's password eye).

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 1: the startup screen's three states,
// each framed alone (?only=startup). The plan-that-will-fly answers carry every FlyingPlan field.
// Gauge photo reasons, the agent's exit and cloud errors use the agent's own plain words (v3);
// the positioning failure is the agent's real wording, not the retired cfclient instruction.
// Page 10: a frame for the Missions page itself. Page 11: a room's coverage, for the editor's green.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: the shell's sidebar shows Fly.

// This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The required gauge photos dialog, its decline step
// and its results, each alone (?only=required), with /gauge/owed answered; an indicator-
// light photo in the sample batch, for the "No gauge read" card.

// This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Answers the gauge photo routes with a batch half
// read — every photo state, the longest filename — so the Gauge photos panel is measured.

/**
 * Layout harness — renders the real pages with worst-case data, in a browser.
 *
 * The app itself cannot be measured in a browser: it reaches the agent through
 * Tauri's `invoke`, which does not exist outside the window. This mounts the
 * same components with the longest values they will ever be handed (a full
 * email address, a hardware id, a failed check with a long reason) so overflow
 * can be measured at the window's minimum width instead of guessed at.
 *
 * Not shipped: `vite build` only builds index.html.
 */

import { createRoot } from "react-dom/client";
import { GettingStarted, HomePage } from "@/pages/home/HomePage";
import { ControlPage } from "@/pages/control/ControlPage";
import { ModeLock } from "@/pages/control/ModeLock";
import type { FlowStart } from "@/pages/control/auto/MissionFlow";
import type { Page, Run } from "@/App";
import { SensorWindow, WINDOWS } from "@/pages/windows/SensorWindow";
import { WindowLog } from "@/pages/sessions/WindowLog";
import { SessionsPage } from "@/pages/sessions/SessionsPage";
import { FlightPlaybackView } from "@/pages/sessions/Playback";
import { PlaybackPage } from "@/pages/playback/PlaybackPage";
import { StartupPage } from "@/pages/startup/StartupPage";
import { SettingsPage } from "@/pages/settings/SettingsPage";
import { DronePage } from "@/pages/drone/DronePage";
import { RoomTempField } from "@/components/TempUnit";
import { setTempUnit } from "@/lib/tempUnit";
import { FlightsPage } from "@/pages/flights/FlightsPage";
import { FlightPage } from "@/pages/flights/FlightPage";
import { Install, SetupPage } from "@/pages/setup/SetupPage";
import {
  EMPTY_INTENT, connectToShell,
  type FlightList, type FlightPlayback, type GaugeBatch, type GaugeOwed, type MissionView, type PlanLimits, type RoomView, type Session,
  type SessionRecord, type SetupState,
  type Telemetry,
} from "@/lib/agent";
import type { LogLine } from "@/lib/commandLog";
import { FlightStrip } from "@/components/FlightStrip";
import { Sidebar } from "@/components/Sidebar";
import type { History } from "@/App";
import { reportInto } from "@/measure";
import { MissionStep } from "@/pages/control/auto/plan/MissionStep";
import { PageHeader } from "@/components/ui";
import { GaugePhotosPanel } from "@/pages/control/GaugePhotos";
import { GaugePhotosRequired, PhotosRead, Received, Required } from "@/components/GaugePhotosRequired";
import "./styles.css";

const session: Session = {
  state: "checks_failed",
  mode: "manual",
  operator: { id: "a0afd4e8", email: "operator@example.com", name: null },
  drone: { hardware_id: "cf-4a3b2c1d0e9f8a7b", battery_v: 3.82, endurance_s: 420 },
  session_id: "3f1c",
  activity: null,
  checks: [
    { key: "radio", label: "Radio", status: "passed", detail: "The drone answered over the radio", data: {} },
    { key: "battery", label: "Battery", status: "passed", detail: "3.82 V — the drone reports it can fly", data: {} },
    {
      key: "positioning", label: "Positioning", status: "failed",
      data: {},
      detail: "No base station signal is reaching the drone where it is now. Check the station is on (front LED solid green) and can see the top of the drone from where it sits.",
    },
  ],
  health_test: {
    ok: false,
    motors: { passed: [1, 4], failed: [2, 3], ok: false },
    battery: { sag_v: 0.61, passed: false, idle_vbat: 4.12, pwm_ratio: 0 },
    battery_error: null,
  },
  retry_required: false,
  radio: { state: "connected", hardware_id: "cf-002f002a3334471239333335", message: null },
  mission: null,
  processing: {
    on: true, chosen: false, last_flight_id: "f1c2d3e4-flight",
    jobs: [{ flight_id: "f1c2d3e4-flight", state: "done", queued_at: "2026-09-29T10:00:00+00:00",
             finished_at: "2026-09-29T10:00:02+00:00", error: null }],
  },
  controls: { key_frame: "operator", operator: [0.4, -1.8], operator_marked_at: "2026-09-30T09:00:00+00:00", live: null },
  flight: null,
  message: "The checks did not pass, so the drone will not arm.",
  can_fly: false,
  restoring: false,
  assisted: false,
  unassisted_reason: "No base station signal is reaching the drone where it is now. Check the station is on (front LED solid green) and can see the top of the drone from where it sits.",
};

const values: Record<string, number> = {
  "stateEstimate.x": 0.12, "stateEstimate.y": -0.34, "stateEstimate.z": 0.31,
  "stateEstimate.vx": 0.02, "stateEstimate.vy": -0.01, "stateEstimate.vz": 0.0,
  "stabilizer.roll": 1.2, "stabilizer.pitch": -0.8, "stabilizer.yaw": 178.4,
  "stabilizer.thrust": 38412, "supervisor.info": 0,
  "pm.vbat": 3.82, "pm.state": 0, "sys.canfly": 1,
  "motor.m1": 38000, "motor.m2": 38210, "motor.m3": 37980, "motor.m4": 38110,
  "baro.temp": 28.6, "baro.pressure": 1013.2,
  "acc.x": 0.01, "acc.y": -0.02, "acc.z": 1.0,
  "gyro.x": 0.4, "gyro.y": -0.3, "gyro.z": 0.1,
  "lighthouse.bsReceive": 0b1111, "lighthouse.bsActive": 0b1111,
  "lighthouse.bsCalVal": 0b0011, "lighthouse.bsGeoVal": 0b0001,
  "lighthouse.bsAvailable": 0b1111,
  "kalman.varPX": 0.004, "kalman.varPY": 0.003, "kalman.varPZ": 0.001,
};
const telemetry: Telemetry = { values, height_m: 0.31, positioned: true, at: 0 };
const history: History = Array.from({ length: 120 }, (_, i) => ({
  t: i / 10, values, height_m: 0.3 + Math.sin(i / 8) * 0.02,
}));

const noop = async () => {};
/**
 * The Control page's actions really run, against the fake fetch below — so
 * Save in the mission editor saves and goes back to the list. Anything the
 * fake does not answer fails quietly, as a refused command would.
 */
const runHere: Run = async (action, label) => {
  try { await action(); } catch (e) { console.warn(`harness: ${label ?? "action"} failed`, e); }
};

/**
 * `?agent=<token>` measures the session views against the agent already running
 * on this machine, by standing in for the Tauri bridge the browser lacks. The
 * token is per-launch and never stored here; without the parameter the harness
 * renders the static pages exactly as before.
 */
const query = new URLSearchParams(location.search);
const agentToken = query.get("agent");

// `?theme=dark|light` pins the tokens, so both themes get measured rather than
// whichever one this machine happens to be set to.
const theme = query.get("theme");
// `?map=2d|3d` pins the room map's view (RoomMap remembers it per machine).
const mapView = query.get("map");
if (mapView === "2d" || mapView === "3d") {
  try { localStorage.setItem("dronedeck.auto.mapView", mapView); } catch { /* private window */ }
}
if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
if (agentToken) {
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
    invoke: async (command: string) =>
      command === "agent_port" ? Number(query.get("port") ?? 8765)
        : command === "agent_token" ? agentToken
          : null,
  };
  await connectToShell();
}

/**
 * The Auto page's plans, served in place of the agent when no agent is given.
 *
 * Worst case on purpose: a long room and mission name, every obstacle kind, a
 * label that wraps, and one leg the agent flags — so the editor, the list and
 * the problem panel are measured with the most they will ever show. Only the
 * plan routes are answered here; everything else goes to the real fetch.
 */
const sampleLimits: PlanLimits = {
  outer: { vertices: [[-2, -2], [2, -2], [2, 2], [-2, 2]], measured: false },
  default_clearance_m: 0.25, min_hold_s: 2, z_min_m: 0.1, z_max_m: 1.0,
  move_speed_m_s: 0.2, climb_rate_m_s: 0.15,
};
const sampleRoom: RoomView = {
  format: 1, id: "lab", name: "Engineering lab, north bay (bench row B and the pump skid)",
  geofence: { shape: "rectangle", vertices: [[-1.7, -1.5], [1.7, -1.5], [1.7, 1.5], [-1.7, 1.5]], z_min: 0.1, z_max: 1.0 },
  obstacles: [
    { id: "bench", kind: "rectangle", label: "Bench", points: [[-0.4, -0.3], [0.4, 0.3]], height_m: 0.9 },
    { id: "pillar", kind: "circle", label: "Pillar", points: [[1.1, -0.9]], radius: 0.2, height_m: null },
    { id: "rail", kind: "line", label: "Guard rail", points: [[-1.4, 1.1], [-0.4, 1.1]], height_m: 1.1 },
  ],
  coverage: null, clearance_m: 0.25, revision: 3,
  created_at: "2026-09-28T10:00:00+00:00", updated_at: "2026-09-28T11:30:00+00:00",
  outer: sampleLimits.outer,
  problems: [{ code: "coverage_not_measured", severity: "warning", where: null,
    message: "This room's Lighthouse coverage has not been measured, so the fence is checked against the agent's default flying area instead. Measure it before trusting the edges of the room." }],
  valid: true,
};
const sampleMission: MissionView = {
  format: 1, id: "m-long", name: "Weekly thermal sweep of pumps, valves and the compressor manifold",
  room_id: "lab", home: [-1.2, -1.0],
  points: [
    { id: "P1", label: "Pump 1 bearing housing", x_m: -1.2, y_m: 0.6, z_m: 0.4, hold_s: 6 },
    { id: "P2", label: "Pump 2", x_m: 0.9, y_m: 0.7, z_m: 0.5, hold_s: 5 },
    { id: "P3", label: "Compressor manifold, upper flange", x_m: 1.2, y_m: 0.0, z_m: 0.6, hold_s: 8 },
    { id: "P4", label: null, x_m: 0.0, y_m: -1.0, z_m: 0.4, hold_s: 5 },
  ],
  cruise_height_m: 0.4, return_to_start: false, end_point_id: "P3", revision: 2, flown_revision: 1,
  created_at: "2026-09-27T09:00:00+00:00", updated_at: "2026-09-28T11:31:00+00:00",
  problems: [
    sampleRoom.problems[0],
    { code: "leg_near_obstacle", severity: "error", where: "P2 → P3", message: "The leg P2 → P3 passes 0.12 m from obstacle Pillar; it needs 0.25 m." },
  ],
  valid: false, path_length_m: 8.4, estimated_duration_s: 96,
};
/**
 * A recorded flight for Playback, worst case: the long mission above flown to
 * its end point at 10 Hz, with a stretch flown on the drone's own estimate (no
 * base station), 1.6 s of samples lost on the link, the operator's keys, a
 * short hold — every kind of event, and more of them than fit a column.
 */
function samplePlaybackOf(mission: MissionView): FlightPlayback {
  const stops: [number, number, number, number][] = [
    [mission.home[0], mission.home[1], mission.cruise_height_m, 0],
    ...mission.points.slice(0, 3).map((p) => [p.x_m, p.y_m, p.z_m, p.hold_s] as [number, number, number, number]),
  ];
  const samples: FlightPlayback["samples"] = [];
  const control: FlightPlayback["control"] = [];
  const holds: [string, number, number][] = [];
  let t = 0;
  const at = (x: number, y: number, z: number, point: string | null, keys = "") => {
    const lost = t > 16 && t < 19.4;
    const gone = t > 30 && t < 31.6;
    if (!gone) {
      samples.push({ t_s: +t.toFixed(1), x_m: x + Math.sin(t) * 0.01, y_m: y, z_m: z, positioned: !lost,
        yaw_deg: -5 + Math.sin(t / 3) * 2, roll_deg: 1.2, pitch_deg: -0.6, speed_m_s: 0.18, vz_m_s: 0.01,
        battery_v: 4.05 - t / 200, temp: 22.4 + t / 100, pressure_hpa: 1013.2, thrust: 54000, point_id: point });
    }
    control.push({ t_s: +t.toFixed(1), state: t < 0.6 ? "armed" : "flying", keys, target: [x, y, z],
      drift_m: 0.03, height_error_m: 0.012 });
    t += 0.1;
  };
  for (let i = 0; i < 8; i++) at(stops[0][0], stops[0][1], i / 8 * stops[0][2], null);
  stops.slice(1).forEach(([x, y, z, hold], n) => {
    const [px, py, pz] = stops[n];
    const steps = Math.ceil(Math.hypot(x - px, y - py) / 0.02);
    for (let i = 1; i <= steps; i++) at(px + (x - px) * i / steps, py + (y - py) * i / steps, pz + (z - pz) * i / steps, null);
    const id = mission.points[n].id;
    const began = t;
    const held = n === 1 ? hold * 0.6 : hold;
    for (let i = 0; i < held * 10; i++) at(x, y, z, id, n === 2 && i > 30 && i < 40 ? "ArrowUp" : "");
    holds.push([id, began, t]);
  });
  const end = +t.toFixed(1);
  for (let i = 0; i < 20; i++) control.push({ ...control[control.length - 1], t_s: +(end + i / 10).toFixed(1), state: i < 15 ? "landing" : "landed" });
  const events: FlightPlayback["events"] = ([
    { t_s: 0, kind: "state", text: "Armed", point_id: null },
    { t_s: 0.6, kind: "state", text: "Took off", point_id: null },
    { t_s: 16.1, kind: "position", text: "Base stations lost for 3.4 s — the position was not measured, the drone flew on its own estimate", point_id: null },
    ...holds.flatMap(([id, a, b]) => [
      { t_s: +a.toFixed(1), kind: "hold" as const, text: `Holding at ${id}`, point_id: id },
      { t_s: +b.toFixed(1), kind: "hold" as const, text: `${id} hold ended`, point_id: id },
    ]),
    { t_s: 30.0, kind: "gap", text: "No samples for 1.6 s — data lost on the link", point_id: null },
    { t_s: end, kind: "state", text: "Landing", point_id: null },
    { t_s: end + 1.5, kind: "state", text: "Landed", point_id: null },
  ] as FlightPlayback["events"]).sort((a, b) => a.t_s - b.t_s);
  const keyAt = holds[2][1] + 3.1;
  events.push({ t_s: +keyAt.toFixed(1), kind: "keys", text: "Operator held ArrowUp", point_id: null },
              { t_s: +(keyAt + 0.9).toFixed(1), kind: "keys", text: "Keys released", point_id: null });
  events.sort((a, b) => a.t_s - b.t_s);
  return {
    flight_id: "f1c2d3e4-playback", source: "supabase", started_at: "2026-10-09T18:31:24+00:00", duration_s: +(end + 1.9).toFixed(1),
    temp_unit: "C", truncated: false,
    notes: ["The plan this flight flew could not be read: an example of a note long enough to wrap across the column at the narrowest width the window allows."],
    outer: sampleLimits.outer, room: sampleRoom, mission, moves: [],
    report: {
      estimate_s: 96, flown_s: end + 1.9, longer_than_estimate: false, notes: ["The trace has a 1.6 s gap at 30.0 s: samples were dropped."],
      legs: mission.points.slice(0, 3).map((p, n) => ({
        to: p.id, label: p.label, leg_m: 1.6, planned_s: 8.0, transit_s: 8.3, reached: true, settle_s: 0.4,
        hold_s: n === 1 ? p.hold_s * 0.6 : p.hold_s, hold_required_s: p.hold_s, hold_long_enough: n !== 1,
        hold_drift_median_m: 0.021, hold_drift_worst_m: 0.064,
        notes: n === 1 ? [`Held ${(p.hold_s * 0.6).toFixed(1)} s of the ${p.hold_s.toFixed(1)} s asked.`] : [],
      })),
    },
    samples, control,
    gaps: [{ from_s: 29.9, to_s: 31.6 }], events,
  };
}
const samplePlayback = samplePlaybackOf(sampleMission);
/** The flight list, worst case: a long name and program, every place a flight
 *  can be (here and uploading, here and uploaded, only in Supabase), both
 *  modes, an abort, and Supabase's error words beside it. */
const sampleFlights: FlightList = {
  cloud: query.get("cloud") === "error" ? "error" : query.get("cloud") === "out" ? "signed_out" : "ok",
  cloud_error: "No connection to Supabase — check this computer's internet",
  flights: [
    { id: "f1", session_id: "s1", started_at: "2026-10-11T14:31:24+00:00", ended_at: "2026-10-11T14:32:06+00:00",
      mode: "auto", program: "mission:m-long@r12 — Weekly thermal sweep of pumps, valves and the compressor manifold",
      outcome: "done", abort_reason: null, operator_email: "operator@example.com", operator_name: null,
      has_plan: true, on_this_computer: true, in_supabase: false, source: "this_computer", upload: "uploading" },
    { id: "f2", session_id: "s2", started_at: "2026-10-10T10:02:00+00:00", ended_at: "2026-10-10T10:02:40+00:00",
      mode: "auto", program: "mission:m1@r3", outcome: "aborted", abort_reason: "lighthouse_lost_in_flight",
      operator_email: "hannah.alexander.long.address@university.example.edu", operator_name: "Hannah Dorothea Alexander-Whitfield",
      has_plan: true, on_this_computer: false, in_supabase: true, source: "supabase", upload: null },
    { id: "f3", session_id: "s3", started_at: "2026-10-09T09:00:00+00:00", ended_at: null,
      mode: "manual", program: null, outcome: null, abort_reason: null,
      operator_email: "kevin@example.com", operator_name: "Kevin",
      has_plan: false, on_this_computer: true, in_supabase: true, source: "this_computer", upload: "uploaded" },
  ],
};
const sessionShown = session;
const sampleMissions: MissionView[] = [
  sampleMission,
  { ...sampleMission, id: "m-ok", name: "Pump check", points: sampleMission.points.slice(0, 2),
    problems: [sampleRoom.problems[0]], valid: true, flown_revision: null, estimated_duration_s: 41 },
];
const gaugeRead = { raw_kpa: null, system_raw_value: null, error: null, system_error: null };
const sampleGaugeBatch: GaugeBatch = {
  id: "9b2f6c1e-0d3a-4e8b-9f21-7c5a3e0b4d11", name: "Pump room inspection, north wall · 14:05",
  created_at: "2026-11-24T14:05:00+00:00", session_id: null, flight_id: "f1c2d3e4-flight",
  state: "sent", last_error: null, sent_at: "2026-11-24T14:05:20+00:00",
  cloud: "ok", cloud_error: null, status: "processing",
  image_count: 7, done_count: 5, failed_count: 1,
  photos: [
    { ...gaugeRead, id: "p1", filename: "IMG_4821.HEIC", sent: true, status: "done",
      kpa: 312.4, state: "warning", system_value: 22, system_state: "ok", annotated: true },
    { ...gaugeRead, id: "p2", filename: "IMG_4822.HEIC", sent: true, status: "done",
      kpa: 488.0, state: "danger", system_value: 81, system_state: "danger", annotated: true },
    { ...gaugeRead, id: "p3", filename: "IMG_4823 (edited) - Pump 3 north wall gauge close-up.HEIC",
      sent: true, status: "done", kpa: null, state: "unreadable",
      error: "no needle was found on the dial", system_value: 45, system_state: "warning", annotated: true },
    { ...gaugeRead, id: "p4", filename: "Screenshot 2026-11-24 at 14.02.11.png", sent: true, status: "failed",
      kpa: null, state: "unreadable", error: "the file is not a photo DroneDeck can open",
      system_value: null, system_state: null, annotated: false },
    { ...gaugeRead, id: "p5", filename: "IMG_4825.HEIC", sent: true, status: "processing",
      kpa: null, state: null, system_value: null, system_state: null, annotated: false },
    { ...gaugeRead, id: "p6", filename: "IMG_4826.HEIC", sent: true, status: "pending",
      kpa: null, state: null, system_value: null, system_state: null, annotated: false },
    // An indicator light, not a gauge: the reader finds neither dial.
    { ...gaugeRead, id: "p7", filename: "IMG_4827 compressor fault light.HEIC", sent: true, status: "done",
      kpa: null, state: "unreadable", error: "no dial was found in the photo",
      system_value: null, system_state: "unreadable", system_error: "no dial was found in the photo", annotated: true },
  ],
};

const sampleOwed: GaugeOwed[] = [
  { flight_id: "d72f2d6a-3220-485c-af24-e4456f5caeb3", label: `Mission: ${"Weekly thermal sweep of pumps, valves and the compressor manifold"}`,
    session_id: null, landed_at: "2026-11-29T21:01:08+00:00" },
  { flight_id: "0b8e1f3c-5a7d-4c2e-9b61-2f4d8a6e1c33", label: "Manual flight",
    session_id: null, landed_at: "2026-11-29T21:20:41+00:00" },
];


/** Redesign v3: three sessions on this computer, so Flights › Sessions, one
 *  session and one flight are measured without an agent. Worst-case names. */
const sampleSessions: SessionRecord[] = [
  { id: "s-2214d12f", operator_id: "u1", operator_email: "operator@example.com", operator_name: "Sample Operator",
    drone_hardware_id: "cf-4a3b2c1d0e9f8a7b", mode: "auto", modes: ["auto"], assisted: true,
    started_at: "2026-11-29T20:52:00+00:00", ended_at: "2026-11-29T21:08:40+00:00", end_reason: "operator", duration_s: 1000,
    flights: [
      { id: "d72f2d6a", mode: "auto", program: "mission:m-long@r2", started_at: "2026-11-29T20:59:30+00:00",
        ended_at: "2026-11-29T21:01:08+00:00", outcome: "completed", abort_reason: null, processing: "done" },
      { id: "e81a3c0b", mode: "auto", program: "mission:gone@r1", started_at: "2026-11-29T21:03:00+00:00",
        ended_at: "2026-11-29T21:04:52+00:00", outcome: null, abort_reason: "lighthouse_lost", processing: "done" },
    ],
    summary: { samples: 980, battery_start_v: 4.12, battery_end_v: 3.79, battery_min_v: 3.71, max_height_m: 0.62, temp_min_c: 22.1, temp_max_c: 24.3 } },
  { id: "s-0fca5fb4", operator_id: "u2", operator_email: "hannah@example.edu", operator_name: "Hannah Alexander",
    drone_hardware_id: "cf-4a3b2c1d0e9f8a7b", mode: "manual", modes: ["manual"], assisted: true,
    started_at: "2026-11-20T14:02:00+00:00", ended_at: "2026-11-20T14:20:10+00:00", end_reason: "battery_low", duration_s: 1090,
    flights: [{ id: "0b8e1f3c", mode: "manual", program: null, started_at: "2026-11-20T14:05:00+00:00",
      ended_at: "2026-11-20T14:07:41+00:00", outcome: "completed", abort_reason: null, processing: null }],
    summary: { samples: 1610, battery_start_v: 4.15, battery_end_v: 3.68, battery_min_v: 3.64, max_height_m: 0.81, temp_min_c: 21.4, temp_max_c: 23.0 } },
];

if (!agentToken) {
  const realFetch = window.fetch.bind(window);
  const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
  // Saving is kept for the page's life, so Save → the list can be checked:
  // the saved mission comes back with its revision bumped, as the agent does.
  const rooms: RoomView[] = [sampleRoom];
  const missions: MissionView[] = [...sampleMissions];
  const upsert = <T extends { id: string }>(list: T[], item: T) => {
    const at = list.findIndex((x) => x.id === item.id);
    if (at < 0) list.push(item); else list[at] = item;
    return item;
  };
  window.fetch = async (input, init) => {
    const path = new URL(String(input), location.href).pathname;
    const post = init?.method === "POST";
    const body = post && typeof init?.body === "string" ? JSON.parse(init.body) : null;
    if (path === "/plan/limits") return json(sampleLimits);
    if (path === "/rooms" && body) return json(upsert(rooms, { ...sampleRoom, ...body }));
    if (path === "/rooms") return json(rooms);
    // A room's predicted coverage, for the editor's green (v3 page 11): short
    // of the front wall, so P4 (0, -1) is outside it and the point list says so.
    if (path.endsWith("/coverage")) {
      const reach: [number, number][] = [[-1.7, -0.6], [1.8, -0.6], [1.95, 1.2], [0.2, 1.75], [-1.9, 1.1]];
      return json({
        measured: null, survey: null,
        predicted: { z_min_m: 0.1, z_max_m: 1.0,
                     slices: [0.1, 0.55, 1.0].map((z) => ({ z_m: z, outline: reach })),
                     everywhere: { shape: "polygon", vertices: reach, z_min: 0.1, z_max: 1.0 } },
      });
    }
    if (path.startsWith("/rooms/")) return json(rooms.find((r) => path.endsWith(r.id)) ?? sampleRoom);
    if (path === "/missions" && body) {
      const before = missions.find((m) => m.id === body.id);
      return json(upsert(missions, { ...sampleMission, problems: [], valid: true, ...body,
        revision: (before?.revision ?? 0) + 1, flown_revision: before?.flown_revision ?? null,
        updated_at: new Date().toISOString() }));
    }
    if (path === "/missions") return json(missions);
    if (path === "/missions/validate") return json(sampleMission);
    // The plan that will fly (FlyingPlan, agent.ts): every field, or ④ reads
    // `unfitted.length` off undefined and the whole harness renders blank.
    if (path.endsWith("/from-drone") || path === "/missions/fit") {
      const at: [number, number] = [values["stateEstimate.x"], values["stateEstimate.y"]];
      return json({ position: at, mission: { ...sampleMission, home: at },
                    space: sampleRoom.geofence, moves: [], unfitted: [] });
    }
    if (path.startsWith("/flights/") && path.endsWith("/result")) {
      return json({
        flight_id: "f1c2d3e4-flight", job: sessionShown.processing.jobs[0],
        result: {
          flight_id: "f1c2d3e4-flight", pipeline_version: "0.1.0", stages: { clean: "stub", classify: "stub" },
          created_at: "2026-09-29T10:00:02+00:00", failures: [],
          points: ["P1", "P2", "P3"].map((id) => ({ point_id: id, verdict: "insufficient_data",
            reasons: ["No model gave a verdict: no classifier yet."], alerts: [] })),
          summary: { P1: { readings: 60 }, P2: { readings: 52 }, P3: { readings: 81 } },
          // ?findings=1 (2026-12-05): a v5 finding (its template is said in the
          // window's unit), an older one (as written, with its unit noted), and
          // a pressure one (hPa either way).
          ...(query.get("findings") ? { findings: [
            { id: "fd1", signal: "temperature", severity: "warning", title: "Warmer than expected near P2",
              unit: "C", peak: 3.1, delta: 1.86, t_start_s: 42, t_end_s: 55,
              sentence: "From 0:42 to 0:55, near P2, the temperature sensor read 3.1 °C above the drone's normal cooling curve at its peak (1.9 °C on average, 9× its noise), for 13 s.",
              sentence_template: "From 0:42 to 0:55, near P2, the temperature sensor read {peak} above the drone's normal cooling curve at its peak ({delta} on average, 9× its noise), for 13 s." },
            { id: "fd2", signal: "temperature", severity: "info", title: "Cooler than expected near P1",
              unit: "C", delta: -0.9, t_start_s: 12, t_end_s: 20,
              sentence: "From 0:12 to 0:20, near P1, the temperature sensor read 1.2 °C below the drone's normal cooling curve at its peak (0.9 °C on average, 5× its noise), for 8 s." },
            { id: "fd3", signal: "pressure", severity: "info", title: "Pressure higher than expected near P3",
              unit: "hPa", peak: 0.31, delta: 0.22, t_start_s: 70, t_end_s: 78,
              sentence: "From 1:10 to 1:18, near P3, the station pressure, corrected for height, was 0.31 hPa above its trend at its peak (0.22 hPa on average, 6× its noise), for 8 s.",
              sentence_template: "From 1:10 to 1:18, near P3, the station pressure, corrected for height, was 0.31 hPa above its trend at its peak (0.22 hPa on average, 6× its noise), for 8 s." },
          ] } : {}),
        },
      });
    }
    // The mission report's verdict: a fault from the photos, which Supabase
    // could not keep (flight_health not migrated) — the report still shows it.
    if (path.startsWith("/health/flights/") && path.endsWith("/run")) {
      const want = query.get("verdict");
      if (want === "waiting") return json({ status: "waiting", waiting_for: ["1 photo batch(es) to finish being read"], health: null });
      return json({ status: "computed", waiting_for: [], stored: false, store_error: "flight_health missing",
        health: { flight_id: "f1c2d3e4-flight", state: want === "ok" ? "ok" : "fault", photo_count: 5, computed_at: "2026-11-24T14:06:00+00:00",
          reasons: want === "ok" ? [] : ["the pressure gauge reads danger", "the status gauge reads danger"],
          evidence: [
            { source: "temperature", level: "warning", reason: "the temperature rose 2.4 °C above the room's at P2" },
            { source: "pressure", level: "ok", reason: "no event beyond the normal wander" },
            { source: "pressure_gauge", level: want === "ok" ? "ok" : "critical", reason: "pressure gauge is danger" },
            { source: "system_gauge", level: want === "ok" ? "ok" : "critical", reason: "system gauge is danger" },
            { source: "lights", level: "missing", reason: "no lights in the photos" },
          ] } });
    }
    // Two base stations at the room's corners, as /station/poses gives them:
    // the tripods on the map (stations.ts), facing back into the room.
    if (path === "/station/poses") {
      return json({ stations: [
        { id: 0, channel: 1, origin: [-2.3, 1.9, 1.62], forward: [0.721, -0.515, -0.464],
          left: [0.581, 0.814, 0], up: [0.377, -0.269, 0.886] },
        { id: 1, channel: 2, origin: [2.4, 2.1, 1.71], forward: [-0.78, -0.468, -0.416],
          left: [0.514, -0.857, 0], up: [-0.357, -0.214, 0.909] },
      ] });
    }
    // The station chain as the lab read it at 07:16 on 2026-10-24: both
    // stations measured and calibrated, and no light on the deck at all.
    if (path === "/station") {
      return json({ connected: true, measuring: false, light_sensors: 0, calibrated: [0, 1], active: [],
        received: [], measured: [0, 1], usable: [], uncertainty_cm: 501.7, ready: false,
        stations: [{ id: 0, channel: 1, calibrated: true, received: false, measured: true, active: false },
                   { id: 1, channel: 2, calibrated: true, received: false, measured: true, active: false }],
        deck: { detected: true, needs_fw: false },
        blocker: { stage: "light", text: "No light reaches the positioning deck (0 of 4 sensors).",
                   fix: "Check both base stations' front LEDs are solid green and can see the top of the drone. Still 0 with the drone 1 m in front of a station: switch the drone off and on; then reseat the positioning deck." } });
    }
    if (path === "/setup/command") {
      return json({ command: "/Applications/DroneDeck.app/Contents/MacOS/dronedeck-agent setup",
                    check: "/Applications/DroneDeck.app/Contents/MacOS/dronedeck-agent setup --check" });
    }
    // Manual's room: where the two stations above reach (agent /station/space).
    if (path === "/station/space") {
      const reach: [number, number][] = [[-1.7, -1.4], [1.8, -1.5], [1.95, 1.2], [0.2, 1.75], [-1.9, 1.1]];
      return json({
        fence_half_extent_m: 2,
        predicted: {
          z_min_m: 0.1, z_max_m: 1.0,
          slices: [0.1, 0.55, 1.0].map((z) => ({ z_m: z, outline: reach })),
          everywhere: { shape: "polygon", vertices: reach, z_min: 0.1, z_max: 1.0 },
        },
      });
    }
    // Gauge photos after the flight (GaugePhotos.tsx): a batch half read, with
    // every state a photo can be in and the longest filename an iPhone gives.
    if (path === "/gauge/owed") return json({ owed: sampleOwed });
    if (path === "/gauge/batches") return json({ batches: [sampleGaugeBatch] });
    if (path.startsWith("/gauge/batches/") && path.endsWith("/annotated")) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#444"/><circle cx="200" cy="120" r="80" fill="#eee" stroke="#0ca30c" stroke-width="6"/><line x1="200" y1="120" x2="250" y2="70" stroke="#111" stroke-width="5"/><text x="390" y="24" text-anchor="end" fill="#fff" font-size="16">312.4 kPa</text></svg>`;
      return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
    }
    if (path.startsWith("/gauge/batches/")) return json(sampleGaugeBatch);
    if (path.startsWith("/history/flights/") && path.endsWith("/playback")) return json(samplePlayback);
    if (path === "/history/flights") return json(sampleFlights);
    if (path === "/history/sessions") return json(sampleSessions);
    if (path.startsWith("/history/sessions/") && path.includes("/samples")) return json([]);
    if (path.startsWith("/history/sessions/")) return json(sampleSessions[0]);
    if (path.startsWith("/missions/")) return json(missions.find((m) => path.endsWith(m.id)) ?? sampleMission);
    return realFetch(input, init);
  };
}

/**
 * The console's worst case: the longest refusal the agent actually sends, a
 * check detail that wraps, and enough lines to make the pane scroll.
 */
const logLines: LogLine[] = [
  { id: 1, at: Date.now() - 42000, kind: "link", text: "Flight agent connected" },
  { id: 2, at: Date.now() - 38000, kind: "command", text: "Start session" },
  { id: 3, at: Date.now() - 37000, kind: "state", text: "idle → starting" },
  { id: 4, at: Date.now() - 36000, kind: "ok", text: "Radio: passed", detail: "The drone answered over the radio" },
  { id: 5, at: Date.now() - 35000, kind: "ok", text: "Battery: passed", detail: "3.82 V — the drone reports it can fly" },
  {
    id: 6, at: Date.now() - 34000, kind: "refused", text: "Positioning: failed",
    detail: "No base station signal is reaching the drone where it is now. Check the station is on (front LED solid green) and can see the top of the drone from where it sits.",
  },
  { id: 7, at: Date.now() - 33000, kind: "state", text: "starting → checks_failed" },
  { id: 8, at: Date.now() - 20000, kind: "command", text: "Battery & motor test" },
  { id: 9, at: Date.now() - 12000, kind: "refused", text: "Battery & motor test: did not pass", detail: "Motors 2, 3 failed" },
  { id: 10, at: Date.now() - 4000, kind: "flight", text: "takeoff", detail: "rising to 0.30 m above the captured ground" },
];

/**
 * Every page is measured inside the REAL shell now — sidebar, flight strip and
 * all. Measuring a page on its own was fine when the chrome was a single bar;
 * with a 15rem rail taken out of the width it would measure a window nobody
 * runs.
 */
/**
 * `?only=<substring>` renders just the sections whose label matches.
 *
 * The harness stacks every page, so a screenshot captures whichever one happens
 * to be at the top. Isolating a section is how a canvas — the room maps, which
 * the DOM measurement cannot see into — gets looked at at all.
 */
const only = query.get("only")?.toLowerCase();
// ?unit=F shows every temperature in °F (lib/tempUnit.ts), as Settings would.
if (query.get("unit") === "F" || query.get("unit") === "C") setTempUnit(query.get("unit") as "C" | "F");

/** A whole-window screen, framed on its own — no sidebar, no strip. */
function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  if (only && !label.toLowerCase().includes(only)) return null;
  return (
    <section className="border-b-4 border-[var(--primary)]">
      <p className="bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[var(--on-primary)]">{label}</p>
      <div className="h-[600px] overflow-hidden [&>div]:!h-full">{children}</div>
    </section>
  );
}

function Shell({ label, page = "fly", children }: { label: string; page?: Page; children: React.ReactNode }) {
  if (only && !label.toLowerCase().includes(only)) return null;
  return (
    <section className="border-b-4 border-[var(--primary)]">
      <p className="bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[var(--on-primary)]">{label}</p>
      <div className="flex h-[900px] bg-[var(--background)] text-[var(--foreground)]">
        <Sidebar
          page={page}
          onNavigate={() => {}}
          session={session}
          starting={false}
          flying={false}
          mode={session.mode}
          onSetMode={() => {}}
          onSignOut={() => {}}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <FlightStrip
            session={session}
            sync={{ pending_flights: 2, pending_events: 5, uploading: null, last_error: null, everything_sent: false,
                    storage_error: null, storage_full: false }}
            connected
            flying={false}
            inSession
            onLand={() => {}}
            onStop={() => {}}
            onEndSession={() => {}}
          />
          <main className="console-scroll min-w-0 flex-1 overflow-y-auto">
            <div className="grid gap-5 px-4 py-5">{children}</div>
          </main>
        </div>
      </div>
    </section>
  );
}

/** Manual in the lab: both stations measured and heard, the drone turned 35°,
 *  and a minute of flying behind it — the room map's trail. */
const twoStations: Record<string, number> = {
  ...values, "stabilizer.yaw": 35, "stateEstimate.x": 0.6, "stateEstimate.y": 0.2,
  "lighthouse.bsReceive": 0b0011, "lighthouse.bsGeoVal": 0b0011, "lighthouse.bsCalVal": 0b0011,
  "lighthouse.width0": 210, "lighthouse.width1": 204, "lighthouse.width2": 198, "lighthouse.width3": 201,
};
const manualTelemetry: Telemetry = { values: twoStations, height_m: 0.55, positioned: true, at: 0 };
const manualHistory: History = Array.from({ length: 160 }, (_, i) => {
  const a = i / 40;
  return { t: i / 10, height_m: 0.3 + i / 640,
           values: { ...twoStations, "stateEstimate.x": 0.6 * Math.sin(a) + i / 400 - 0.4 + 0.4,
                     "stateEstimate.y": -0.9 + i / 120 * 0.8 } };
});

const control = (label: string, override: Partial<Session>, autoStart?: FlowStart,
                 live: { telemetry: Telemetry; history: History } = { telemetry, history }) => (
  <Shell label={label}>
    <ControlPage
      autoStart={autoStart}
      session={{ ...session, ...override }}
      telemetry={live.telemetry}
      history={live.history}
      intent={{ ...EMPTY_INTENT, up: true, yaw_left: true }}
      flying={false}
      run={runHere}
      logLines={logLines}
      onClearLog={() => {}}
      onOpenSessions={() => {}}
      intro={override.state === "idle" || override.state === "signed_out" ? (
        <GettingStarted session={{ ...session, ...override }} telemetry={live.telemetry} sync={null}
                        connected run={runHere} onGo={() => {}} />
      ) : undefined}
    />
  </Shell>
);

/** Set up step 2: a new drone that needs both parts, and a fully installed
 *  drone opened to reinstall a part. */
const setupBase: Omit<SetupState, "phase" | "parts" | "facts" | "message"> = {
  current: null, progress: 0, order: ["main", "lighthouse"],
  labels: { main: "Drone firmware", lighthouse: "Positioning deck" },
};
const setupNew: SetupState = {
  ...setupBase, phase: "ready", message: null,
  facts: { battery_v: 4.12 },
  parts: { main: "needed", lighthouse: "needed" },
};
const setupDone: SetupState = {
  ...setupBase, phase: "done", message: "This drone's software is already installed.",
  facts: { battery_v: 4.12 },
  parts: { main: "installed", lighthouse: "installed" },
};
const setupCommand = {
  command: "/Applications/DroneDeck.app/Contents/MacOS/dronedeck-agent setup",
  check: "/Applications/DroneDeck.app/Contents/MacOS/dronedeck-agent setup --check",
};
const setupSession: Session = { ...session, session_id: null, radio: { state: "searching", message: "Looking for the drone…", hardware_id: null } };

createRoot(document.getElementById("root")!).render(
  <div className="bg-[var(--background)] text-[var(--foreground)]">
    {/* Redesign v3 page 1: the startup screen is the whole window, so it is
        framed alone rather than inside the shell. */}
    <Frame label="Startup · starting the agent"><StartupPage connected={false} /></Frame>
    <Frame label="Startup · signing back in"><StartupPage connected={true} /></Frame>
    <Frame label="Startup · agent stopped">
      <StartupPage connected={false}
                   agentExit="The flight agent stopped unexpectedly. Quit and reopen DroneDeck; if it stops again, its log file has the details."
                   logPath="/Users/operator/Library/Logs/DroneDeck/agent.log" />
    </Frame>
    {/* Redesign v3's new pages (2026-12-02). */}
    {/* Page 10: the Missions page as App.tsx renders it. */}
    <Shell label="Missions page">
      <div className="grid gap-5">
        <PageHeader title="Missions" />
        <MissionStep run={runHere} telemetry={telemetry} selectedId={null} onUse={() => {}}
                     listNote="Open a mission to fly it, or choose it in Fly › Auto › ① Plan." />
      </div>
    </Shell>
    <Shell label="Settings"><SettingsPage session={session} run={runHere} /></Shell>
    <Shell label="Drone · set up & health" page="setup">
      <DronePage view="setup" sensor="flight" onSensor={() => {}} logOpen={false} onLog={() => {}}
                 session={setupSession} setup={setupNew} telemetry={telemetry} history={history}
                 run={runHere} onGo={() => {}} refreshKey="h" mode="manual" />
    </Shell>
    {/* Page 16: nothing missing — step ② folds to a done row with Check and Commands. */}
    <Shell label="Drone · set up & health, all installed" page="setup">
      <DronePage view="setup" sensor="flight" onSensor={() => {}} logOpen={false} onLog={() => {}}
                 session={setupSession} setup={setupDone} telemetry={telemetry} history={history}
                 run={runHere} onGo={() => {}} refreshKey="h" mode="manual" />
    </Shell>
    <Shell label="Drone · live sensors, environment" page="sensors">
      <DronePage view="sensors" sensor="environment" onSensor={() => {}} logOpen={false} onLog={() => {}}
                 session={session} setup={setupNew} telemetry={telemetry} history={history}
                 run={runHere} onGo={() => {}} refreshKey="h" mode="manual" />
    </Shell>
    {/* 2026-12-05: the room temperature as a number and a °C/°F toggle, accepted and refused. */}
    <Shell label="Room temp · accepted and refused">
      <div className="grid max-w-md gap-6">
        <RoomTempField ambient="72F" setAmbient={() => {}} />
        <RoomTempField ambient="150F" setAmbient={() => {}} />
        <RoomTempField ambient="72 degF" setAmbient={() => {}} />
        <RoomTempField ambient="F" setAmbient={() => {}} />
      </div>
    </Shell>
    <Shell label="Drone · live sensors" page="sensors">
      <DronePage view="sensors" sensor="positioning" onSensor={() => {}} logOpen={false} onLog={() => {}}
                 session={session} setup={setupNew} telemetry={telemetry} history={history}
                 run={runHere} onGo={() => {}} refreshKey="h" mode="manual" />
    </Shell>
    {!agentToken && (
      <>
        <Shell label="Flights · sessions">
          <FlightsPage view="sessions" onView={() => {}} refreshKey="h" mode="manual" sessionId={null} onSelectSession={() => {}} />
        </Shell>
        <Shell label="Flights · one session">
          <FlightsPage view="sessions" onView={() => {}} refreshKey="h" mode="auto" sessionId="s-2214d12f" onSelectSession={() => {}} />
        </Shell>
        <Shell label="Flights · one flight">
          <FlightPage flight={sampleSessions[0].flights[0]} title={sampleMission.name} sessionId="s-2214d12f" operator="Sample Operator"
                      session={sessionShown} run={runHere} onBack={() => {}} />
        </Shell>
        {/* Page 15: the same flight on its Replay tab. */}
        <Shell label="Flights · one flight, replay">
          <FlightPage flight={sampleSessions[0].flights[0]} title={sampleMission.name} sessionId="s-2214d12f" operator="Sample Operator" startView="replay" startAt={33}
                      session={sessionShown} run={runHere} onBack={() => {}} />
        </Shell>
      </>
    )}
    {!agentToken && (
      <Shell label="Flights · all flights">
        <FlightsPage view="all" onView={() => {}} refreshKey="h" mode="auto" sessionId={null} onSelectSession={() => {}} />
      </Shell>
    )}
    <Shell label="Control · Auto page while a Manual session is open">
      <ModeLock session={{ ...session, mode: "manual", state: "ready" }} looking="auto" onBack={() => {}} />
    </Shell>
    <Shell label="Set up · new drone">
      <SetupPage session={setupSession} setup={setupNew} run={runHere} onGo={() => {}} />
    </Shell>
    <Shell label="Set up · install by command">
      <Install setup={setupNew} run={runHere} busy={false} onClose={() => {}} command={setupCommand} />
    </Shell>
    <Shell label="Set up · installed, reinstall">
      <Install setup={setupDone} run={runHere} busy={false} onClose={() => {}} command={setupCommand} />
    </Shell>
    <Shell label="Home">
      <HomePage session={session} telemetry={telemetry} sync={null} connected run={noop} onGo={() => {}} />
    </Shell>
    {/* Redesign v3: Fly before a session (the drone not found, as in the lab
        with no dongle), and with the checks failed. */}
    {control("Fly · idle, no radio", { state: "idle", session_id: null, message: null, checks: [], health_test: null,
      radio: { state: "searching", message: "No Crazyradio found. Plug the dongle in, directly rather than through a hub.", hardware_id: null } },
      undefined, { telemetry: { values: {}, height_m: null, positioned: false, at: 0 }, history: [] })}
    {/* 2026-12-05: Sign in, its password with the eye button. */}
    {control("Fly · signed out", { state: "signed_out", operator: null, session_id: null, message: null,
                                   checks: [], health_test: null })}
    {control("Fly · checks failed", { state: "checks_failed" })}
    {control("Control · awaiting confirmation", { state: "awaiting_confirmation" })}
    {control("Control · retry required", {
      state: "ready", retry_required: true,
      message: "The drone reports it has tumbled — motors stopped. The flight ended early — press Retry to check the drone again before flying.",
    })}
    {control("Control · Auto, ready", { state: "ready", mode: "manual", assisted: true, message: null })}
    {control("Auto · ① Mission list", { state: "idle", mode: "auto", assisted: true, message: null, checks: [], health_test: null })}
    {/* 2026-12-05: the Hover test is back in ① Plan; a ready session shows its height and hold. */}
    {control("Auto · ① Mission list, session ready", { state: "ready", mode: "auto", assisted: true, message: null, retry_required: false })}
    {control("Auto · ① Mission editor", { state: "idle", mode: "auto", assisted: true, message: null, checks: [], health_test: null },
             { step: 1, missionId: "m-long", view: "edit" })}
    {control("Auto · ② Check", { state: "awaiting_confirmation", mode: "auto", assisted: true, message: null },
             { step: 4, missionId: "m-long" })}
    {control("Auto · ③ Fly, flying", {
      state: "busy", mode: "auto", activity: "mission", assisted: true, message: "Holding at P2",
      mission: {
        id: "m-long", name: sampleMission.name, revision: 2, room_id: "lab", points: ["P1", "P2", "P3", "P4"],
        state: "holding", current_point_id: "P2", completed_point_ids: ["P1"],
        last_event: { kind: "hold_started", at_s: 31.2, point_id: "P2", detail: "Holding at P2 for 5 s — 4 cm off the point" },
      },
      processing: {
        on: true, chosen: false, last_flight_id: null, jobs: [],
      },
    }, { step: 5, missionId: "m-long" })}
    {/* The required-photos dialog covers the window, so each state is shown
        alone: ?only=required (the ask), required-decline, required-received. */}
    {only === "required" && <GaugePhotosRequired session={session} connected flying={false} />}
    {only === "required-decline" && (
      <Required flight={sampleOwed[0]} waiting={2} startDeclining onUploaded={() => {}} onDeclined={() => {}} />
    )}
    {only === "required-received" && <Received batch={sampleGaugeBatch} onDone={() => {}} onViewResults={() => {}} />}
    {only === "photos-read" && <PhotosRead batch={sampleGaugeBatch} onView={() => {}} onDismiss={() => {}} />}
    {/* The Gauge photos panel on its own, full height: inside the Control
        sections it sits below the 900 px frame, where a screenshot cannot see it. */}
    {(!only || "gauge photos".includes(only)) && (
      <section className="border-b-4 border-[var(--primary)] bg-[var(--background)] text-[var(--foreground)]">
        <p className="bg-[var(--primary)] px-3 py-1 text-xs font-bold text-[var(--on-primary)]">Gauge photos · half read</p>
        <div className="p-4"><GaugePhotosPanel session={session} label="Manual flight" /></div>
      </section>
    )}
    {control("Auto · ③ Fly, landed", {
      state: "ready", mode: "auto", activity: null, assisted: true, message: null,
      mission: {
        id: "m-long", name: sampleMission.name, revision: 2, room_id: "lab", points: ["P1", "P2", "P3"],
        state: "done", current_point_id: null, completed_point_ids: ["P1", "P2", "P3"],
        last_event: { kind: "done", at_s: 88.0, point_id: null, detail: "Mission complete" },
      },
    }, { step: 5, missionId: "m-long" })}
    {control("Auto · full screen editor", { state: "idle", mode: "auto", assisted: true, message: null, checks: [], health_test: null },
             { step: 1, missionId: "m-long", view: "edit", full: true })}
    {control("Control · Manual, armed", {
      state: "busy", mode: "manual", activity: "manual", assisted: true, message: null,
    })}
    {control("Control · Manual, arrows from you", {
      state: "busy", mode: "manual", activity: "manual", assisted: true, message: null,
      controls: { key_frame: "operator", operator: [0.4, -1.8], operator_marked_at: "2026-09-30T09:00:00+00:00",
                  live: { chosen: "operator", active: "operator", reason: null, forward_deg: 72.5,
                          operator: [0.4, -1.8], operator_source: "marked" } },
    })}
    {control("Control · Manual, arrows near you", {
      state: "busy", mode: "manual", activity: "manual", assisted: true, message: null,
      controls: { key_frame: "operator", operator: [0.4, -1.8], operator_marked_at: "2026-09-30T09:00:00+00:00",
                  live: { chosen: "operator", active: "room", reason: "near_operator", forward_deg: 0,
                          operator: [0.4, -1.8], operator_source: "marked" } },
    })}
    {control("Control · Manual, arrows no position", {
      state: "busy", mode: "manual", activity: "manual", assisted: false, message: null,
      controls: { key_frame: "room", operator: null, operator_marked_at: null,
                  live: { chosen: "room", active: "takeoff", reason: "no_position", forward_deg: -116,
                          operator: null, operator_source: null } },
    })}
    {control("Control · Manual, the room from the stations, flying", {
      state: "busy", mode: "manual", activity: "manual", assisted: true, message: null,
      controls: { key_frame: "operator", operator: [0.4, -1.8], operator_marked_at: "2026-09-30T09:00:00+00:00",
                  live: { chosen: "operator", active: "operator", reason: null, forward_deg: 72.5,
                          operator: [0.4, -1.8], operator_source: "marked" } },
    }, undefined, { telemetry: manualTelemetry, history: manualHistory })}
    {control("Control · Manual, the room from the stations, on the ground", {
      state: "ready", mode: "manual", activity: null, assisted: true, message: null,
      controls: { key_frame: "room", operator: null, operator_marked_at: null, live: null },
    }, undefined, { telemetry: { ...manualTelemetry, height_m: 0.0 }, history: [] })}
    {control("Control · Manual, not placed — no light", {
      state: "awaiting_confirmation", mode: "manual", assisted: false,
    }, undefined, { telemetry: { values: { ...twoStations, "lighthouse.bsReceive": 0, "lighthouse.width0": 0,
      "lighthouse.width1": 0, "lighthouse.width2": 0, "lighthouse.width3": 0, "stabilizer.yaw": 20 },
      height_m: null, positioned: false, at: 0 }, history: [] })}
    {control("Control · Manual, unassisted, look again", {
      state: "awaiting_confirmation", mode: "manual", assisted: false,
    })}
    {control("Control · Manual, no position, on the ground", {
      state: "ready", mode: "manual", activity: null, assisted: false, message: null,
      controls: { key_frame: "operator", operator: null, operator_marked_at: null, live: null },
    })}
    {WINDOWS.map((w) => (
      <Shell key={w.key} label={`Window · ${w.label}`}>
        <SensorWindow windowKey={w.key} telemetry={telemetry} history={history} session={session} onOpenLog={() => {}} />
      </Shell>
    ))}
    {!agentToken && (
      <>
        <Shell label="Playback · the page, all flights">
          <PlaybackPage refreshKey="h" mode={(query.get("mode") as "auto" | "manual") ?? "auto"} />
        </Shell>
        <Shell label="Playback · mid-flight">
          <FlightPlaybackView flightId="f1c2d3e4-playback" title={sampleMission.name} onBack={() => {}} startAt={33} />
        </Shell>
        <Shell label="Playback · full screen">
          <FlightPlaybackView flightId="f1c2d3e4-playback" title={sampleMission.name} onBack={() => {}} startAt={18} startFullScreen />
        </Shell>
      </>
    )}
    {agentToken && (
      <>
        <Shell label="Window log · Flight">
          <WindowLog windowKey="flight" refreshKey="h" mode={(query.get("mode") as "auto" | "manual") ?? "manual"} onBack={() => {}} />
        </Shell>
        <Shell label="Sessions">
          <SessionsPage refreshKey="h" mode={(query.get("mode") as "auto" | "manual") ?? "manual"} selectedId={query.get("session")} onSelect={() => {}} />
        </Shell>
        {/* `?edit=<mission id>`: the real editor on the real agent — edit, save
            and reopen a saved mission end to end (2026-10-25). */}
        <Shell label="Plan · editor on the agent">
          <MissionStep run={runHere} telemetry={telemetry} selectedId={null} onUse={() => {}}
                       openEditor={query.get("edit") ?? undefined} />
        </Shell>
      </>
    )}
  </div>,
);

// `?measure=1` walks the rendered DOM for anything crossing the viewport and
// writes the verdict into the page, where --dump-dom can read it. Two frames,
// so React has committed and the canvas has had its first ResizeObserver pass.
if (query.has("measure")) {
  requestAnimationFrame(() => requestAnimationFrame(() => reportInto("measure-report")));
}
