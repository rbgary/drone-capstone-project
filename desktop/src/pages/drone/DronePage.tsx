// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New page for redesign v3: Set up and the five live sensor
// windows under one Drone page, each rendered exactly as before.

/**
 * Drone — the machine itself.
 *
 *   Set up & health   SetupPage.tsx, as it was
 *   Live sensors      the five sensor windows (SensorWindow.tsx) as five
 *                     choices on one page instead of five sidebar entries; each
 *                     window and its history log (WindowLog.tsx) is unchanged
 */

import type { Destination, History, Run } from "@/App";
import type { Mode, Session, SetupState, Telemetry } from "@/lib/agent";
import { Segmented } from "@/components/ui";
import { SetupPage } from "@/pages/setup/SetupPage";
import { SensorWindow, WINDOWS, type WindowKey } from "@/pages/windows/SensorWindow";
import { WindowLog } from "@/pages/sessions/WindowLog";

export type DroneView = "setup" | "sensors";

const VIEWS = [
  { key: "setup", label: "Set up & health" },
  { key: "sensors", label: "Live sensors" },
] as const;

export function DronePage(props: {
  view: DroneView;
  onView: (view: DroneView) => void;
  sensor: WindowKey;
  onSensor: (sensor: WindowKey) => void;
  logOpen: boolean;
  onLog: (open: boolean) => void;
  session: Session | null;
  setup: SetupState | null;
  telemetry: Telemetry | null;
  history: History;
  run: Run;
  onGo: (to: Destination) => void;
  refreshKey: unknown;
  mode: Mode;
}) {
  const { view, onView, sensor, onSensor, logOpen, onLog } = props;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Drone" options={VIEWS} value={view} onChange={onView} />
        {view === "sensors" && !logOpen && (
          <Segmented label="Sensor" options={WINDOWS.map((w) => ({ key: w.key, label: w.label }))}
                     value={sensor} onChange={onSensor} />
        )}
      </div>
      {view === "setup" ? (
        <SetupPage session={props.session} setup={props.setup} run={props.run} onGo={props.onGo} />
      ) : logOpen ? (
        <WindowLog windowKey={sensor} refreshKey={props.refreshKey} mode={props.mode} onBack={() => onLog(false)} />
      ) : (
        <SensorWindow windowKey={sensor} telemetry={props.telemetry} history={props.history}
                      session={props.session} onOpenLog={() => onLog(true)} />
      )}
    </div>
  );
}
