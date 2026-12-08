// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Set up & health and Live sensors are two pages, each with its own sidebar entry;
// the two tests are run on Fly, and only their results are shown here, each with a button to Fly.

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
 * The drone's two places in the sidebar (2026-12-05: one each, under a "Drone"
 * heading, instead of one Drone page with a toggle — Live sensors was missed).
 *
 *   Set up & health   SetupPage.tsx, as it was; the battery & motor test result
 *                     and where to run the hover test (both run on Fly); position uncertainty
 *                     (live) and the window's command log beside them
 *   Live sensors      the five sensor windows (SensorWindow.tsx) as five
 *                     choices on one page instead of five sidebar entries; each
 *                     window and its history log (WindowLog.tsx) is unchanged
 */

import type { Destination, History, Run } from "@/App";
import type { Mode, Session, SetupState, Telemetry } from "@/lib/agent";
import type { LogLine } from "@/lib/commandLog";
import { Button, PageHeader, Panel, Segmented, StatusDot } from "@/components/ui";
import { HealthTestPanel } from "@/pages/control/ControlPage";
import { stationsWords } from "@/pages/control/VitalsNow";
import { useStationsHeard } from "@/lib/stationsHeard";
import { CommandLog } from "@/pages/control/CommandLog";
import { LiveChart } from "@/pages/windows/LiveChart";
import { SetupPage } from "@/pages/setup/SetupPage";
import { SensorWindow, WINDOWS, type WindowKey } from "@/pages/windows/SensorWindow";
import { WindowLog } from "@/pages/sessions/WindowLog";

export type DroneView = "setup" | "sensors";

const TITLES: Record<DroneView, string> = { setup: "Set up & health", sensors: "Live sensors" };

export function DronePage(props: {
  view: DroneView;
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
  /** Open Fly in Auto at ① Plan, where the Hover test is (App.tsx). */
  onHoverTest?: () => void;
  refreshKey: unknown;
  mode: Mode;
  /** The window's command log (App.tsx), shown beside Set up. */
  logLines?: LogLine[];
  onClearLog?: () => void;
}) {
  const { view, sensor, onSensor, logOpen, onLog } = props;
  return (
    <div className="grid gap-5">
      <PageHeader title={TITLES[view]} />
      {view === "setup" ? (
        <div className="@container">
          <div className="grid items-start gap-5 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,1fr)]">
            <div className="grid min-w-0 gap-5">
              <SetupPage session={props.session} setup={props.setup} run={props.run} onGo={props.onGo} embedded />
              <Health session={props.session} onGo={props.onGo} onHoverTest={props.onHoverTest} />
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
 * The two tests, as results only (2026-12-05, the owner): both are RUN on Fly —
 * the Battery & motor test from Fly's action row, the Hover test in Auto at
 * ① Plan, above the mission list — because they need a session and they fly.
 * Here was a second place to run them, which hid the Hover test from Fly.
 *
 * The agent reports the last motor test (Session.health_test), so its result is
 * shown. It keeps no last hover test, so that panel points to where it is run.
 */
function Health({ session, onGo, onHoverTest }: {
  session: Session | null;
  onGo: (to: Destination) => void;
  onHoverTest?: () => void;
}) {
  return (
    <>
      {/* Run on Fly only: it spins the motors, and Fly has the session, the
          strip with Emergency stop and the reason when it cannot run. */}
      {session?.health_test ? (
        <HealthTestPanel result={session.health_test}
                         footer={<Button onClick={() => onGo("fly")}>Test again on Fly</Button>} />
      ) : (
        <Panel title="Battery & motor test">
          <div className="grid gap-3">
            <p className="text-sm text-[var(--muted)]">Not run in this session yet. Run it from Fly.</p>
            <div><Button onClick={() => onGo("fly")}>Go to Fly</Button></div>
          </div>
        </Panel>
      )}
      <Panel title="Hover test">
        <div className="grid gap-3">
          <p className="text-sm text-[var(--muted)]">Rises, holds and lands where it started. Run it on Fly, in Auto, at step 1.</p>
          <div><Button onClick={() => (onHoverTest ? onHoverTest() : onGo("fly"))}>Go to the hover test</Button></div>
        </div>
      </Panel>
    </>
  );
}
