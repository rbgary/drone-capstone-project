// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 16: Set up without its own heading; the
// position chart says whether the position is trusted and which stations are heard; the motor
// test can be run from here. Page 17: the sensor buttons sit on the Live row.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 2: names the motor test's button as Fly shows it.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). New page for redesign v3: Set up with the hover test (Auto only),
// the motor test result, position uncertainty and the log; the five live sensor windows as before.

/**
 * Drone — the machine itself.
 *
 *   Set up & health   SetupPage.tsx, as it was; the hover test (Auto only) and
 *                     the battery & motor test result; position uncertainty
 *                     (live) and the window's command log beside them
 *   Live sensors      the five sensor windows (SensorWindow.tsx) as five
 *                     choices on one page instead of five sidebar entries; each
 *                     window and its history log (WindowLog.tsx) is unchanged
 */

import { useState } from "react";
import type { Destination, History, Run } from "@/App";
import type { Mode, Session, SetupState, Telemetry } from "@/lib/agent";
import type { LogLine } from "@/lib/commandLog";
import { api } from "@/lib/agent";
import { Button, PageHeader, Panel, Segmented, StatusDot } from "@/components/ui";
import { flightBlocked, HealthTestPanel } from "@/pages/control/ControlPage";
import { stationsWords } from "@/pages/control/VitalsNow";
import { useStationsHeard } from "@/lib/stationsHeard";
import { HoverTestPanel } from "@/pages/control/auto/HoverTestPanel";
import { CommandLog } from "@/pages/control/CommandLog";
import { LiveChart } from "@/pages/windows/LiveChart";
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
  /** The window's command log (App.tsx), shown beside Set up. */
  logLines?: LogLine[];
  onClearLog?: () => void;
}) {
  const { view, onView, sensor, onSensor, logOpen, onLog } = props;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Drone" />
        <Segmented label="Drone" options={VIEWS} value={view} onChange={onView} />
      </div>
      {view === "setup" ? (
        <div className="@container">
          <div className="grid items-start gap-5 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,1fr)]">
            <div className="grid min-w-0 gap-5">
              <SetupPage session={props.session} setup={props.setup} run={props.run} onGo={props.onGo} embedded />
              <Health {...props} />
            </div>
            <div className="grid min-w-0 gap-5">
              <PositionPanel telemetry={props.telemetry} history={props.history} />
              {props.logLines && props.onClearLog && (
                <Panel title="Log" bodyClassName="overflow-hidden rounded-b-xl">
                  <div className="flex h-64 flex-col"><CommandLog lines={props.logLines} onClear={props.onClearLog} /></div>
                </Panel>
              )}
            </div>
          </div>
        </div>
      ) : logOpen ? (
        <WindowLog windowKey={sensor} refreshKey={props.refreshKey} mode={props.mode} onBack={() => onLog(false)} />
      ) : (
        <SensorWindow windowKey={sensor} telemetry={props.telemetry} history={props.history}
                      session={props.session} onOpenLog={() => onLog(true)}
                      controls={<Segmented label="Sensor" options={WINDOWS.map((w) => ({ key: w.key, label: w.label }))}
                                           value={sensor} onChange={onSensor} />} />
      )}
    </div>
  );
}

/**
 * Position uncertainty over time, with the drone's own verdict and the
 * stations it hears (redesign v3 page 16) — the same words as Fly's Live card.
 */
function PositionPanel({ telemetry, history }: { telemetry: Telemetry | null; history: History }) {
  const stations = useStationsHeard(telemetry);
  const said = stations ? stationsWords(stations) : null;
  const now = telemetry ? uncertaintyCm(telemetry.values) : null;
  return (
    <Panel title="Position uncertainty (cm)"
           action={telemetry ? (
             <span className="text-xs font-medium">
               <StatusDot tone={telemetry.positioned ? "good" : "warning"}>
                 {telemetry.positioned ? "Position trusted" : "Position not trusted"}{now != null ? ` · ${now.toFixed(1)} cm` : ""}
               </StatusDot>
             </span>
           ) : undefined}>
      <div className="grid gap-2">
        <LiveChart unit="cm" height={120}
                   samples={history.map((f) => ({ t: f.t, value: uncertaintyCm(f.values) }))} />
        {said && <p className="text-xs"><span className="text-[var(--muted)]">Base stations </span><StatusDot tone={said.tone}>{said.text}</StatusDot></p>}
      </div>
    </Panel>
  );
}

/** The worst horizontal position variance as cm — the same reading as Fly's vitals (VitalsNow.tsx). */
function uncertaintyCm(values: Record<string, number>): number | null {
  const worst = Math.max(values["kalman.varPX"] ?? 0, values["kalman.varPY"] ?? 0);
  return worst ? Math.sqrt(worst) * 100 : null;
}

/**
 * The hover test and the battery & motor test, beside Set up.
 *
 * THE HOVER TEST IS AUTO ONLY, as it was in Auto's step 1: it starts the
 * session in the mode the sidebar shows, so in Manual it would start a Manual
 * session — a different thing. In Manual it is shown, disabled, with the reason.
 * The motor test's result is the one Fly shows; it is run from Fly's header (Battery & motor test).
 */
function Health({ session, run, mode }: { session: Session | null; run: Run; mode: Mode }) {
  const [ambient, setAmbient] = useState("22C");
  return (
    <>
      {/* Live only when the session itself is Auto — looking at Auto during a
          Manual session is the mode lock's case, as on Fly. */}
      {session && mode === "auto" && session.mode === "auto" ? (
        <HoverTestPanel session={session} run={run} ambient={ambient} setAmbient={setAmbient} />
      ) : (
        <Panel title="Hover test">
          <p className="text-sm text-[var(--muted)]">Auto only. Switch the sidebar to Auto to run it.</p>
        </Panel>
      )}
      {session?.health_test ? (
        <HealthTestPanel result={session.health_test} />
      ) : (
        <Panel title="Battery & motor test">
          <p className="text-sm text-[var(--muted)]">Not run in this session yet.</p>
        </Panel>
      )}
      {/* Test again here as well as on Fly (redesign v3 page 16): the same
          request, refused for the same reason, said under the button. */}
      {session && (() => {
        const why = flightBlocked(session);
        return (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void run(api.healthTest, "Battery & motor test")} disabled={why !== null}
                    title={why ?? undefined}>
              {session.activity === "health_test" ? "Testing…" : session.health_test ? "Test motors again" : "Battery & motor test"}
            </Button>
            {why && <span className="text-xs text-[var(--muted)]">{why}</span>}
          </div>
        );
      })()}
    </>
  );
}
