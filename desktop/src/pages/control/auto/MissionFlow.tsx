// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
// from design-rationale notes (dates and reasons kept); no code change.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A session that ends answers its landed run, so "What next?"
// never comes back in the next session.

// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). One source for the chosen mission; a landed run shows only
// "What next?" until answered; a mission saved in ① is chosen.

// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The Hover test is back in step ① Plan, above the mission list.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 pages 4–5: the Plan row gives the mission's estimated length;
// in the air the flow is the map alone, without the step row. Page 11: ① Plan's editor opening is
// passed up, so the flow can fill the window.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: the steps as a list (StepList), the same
// order and rules; the Hover test moved to Drone.

// This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Step ① Plan now shows the Hover test panel
// above the mission list.

/**
 * The Auto flow, in the order the operator works (2026-10-05, design review):
 * ① Plan → ② Position → ③ Flyable space → ④ Auto-correct → ⑤ Fly.
 *
 * ① also offers the Hover test above the mission list (HoverTestPanel.tsx,
 * 2026-11-20): flown instead of a mission, so it needs none chosen. Redesign v3
 * moved it to Drone › Set up & health, where it was hard to find; it came back
 * here on 2026-12-05 (the owner) — it is flown, so it belongs on Fly.
 *
 * Adapted from the Zoomaa booking flow (booking_flow_screen.dart): one screen,
 * the steps in order (a list here, StepList), back always allowed, forward only once the step
 * before is satisfied — and here "satisfied" is read from the agent, never
 * decided by the page:
 *
 *   ① Plan          done when a mission is chosen that the agent says is valid
 *   ② Position      done when the drone says its position has settled
 *                   (/station ready) — measured here from where it sits
 *   ③ Flyable space the green: predicted from the base station, walked, or
 *                   the default area; never changes the plan
 *   ④ Auto-correct  the agent corrects the plan on its own; done while the
 *                   corrected plan can fly, undone the moment it cannot
 *   ⑤ Fly           the session, its checks and the area first (CheckStep),
 *                   then Start mission; LOCKED here while a mission flies
 *
 * The chosen mission has one source (below, 2026-12-05): picked, saved new in
 * ①, sent from the Missions page, or in the air. Nothing is remembered on the
 * machine. A landed run shows only FlyStep's "What next?" until answered.
 */

import { useEffect, useRef, useState } from "react";
import type { History, Run } from "@/App";
import { api, type MissionProgress, type MissionView, type Session, type Telemetry } from "@/lib/agent";
import { CheckStep, checkComplete } from "./CheckStep";
import { FlyStep } from "./FlyStep";
import { MissionStep } from "./plan/MissionStep";
import { StepList, type FlowStep, type StepState } from "./StepBar";
import { PositionStep } from "./PositionStep";
import { FlightPlanCheck } from "./FlightPlanCheck";
import { HoverTestPanel } from "./HoverTestPanel";
import { useStation } from "@/components/StationStages";
import { formatDuration } from "@/lib/format";

/**
 * A mission run that landed and was answered ("Run another mission" or the
 * session ended): kept for as long as the app is open, so leaving Fly and
 * coming back does not skip the choice, and the same run never asks twice.
 */
let answeredRun: string | null = null;

/** One landed run, told apart from the next run of the same mission. */
function runKey(p: MissionProgress): string {
  return `${p.id}:${p.state}:${p.last_event?.at_s ?? ""}`;
}

const TERMINAL: MissionProgress["state"][] = ["done", "aborted", "interrupted", "failed"];

/** Where the flow opens. Without it, ① — or ⑤ while a mission flies. The app
 *  sets it when Missions sends a mission to fly (②) and when Set up & health
 *  opens the Hover test (①); the layout harness sets it to measure every step. */
export type FlowStart = { step?: FlowStep; missionId?: string; view?: "edit"; full?: boolean };

export function MissionFlow({ session, run, telemetry, history, ambient, setAmbient, start, full = false, onFullScreen, onEditing, heightClass }: {
  /** ① Plan's editor opened or closed (redesign v3 page 11). */
  onEditing?: (editing: boolean) => void;
  /** Whether the flow is filling the window (AutoControl's FullScreenFrame). */
  full?: boolean;
  onFullScreen?: () => void;
  /** The room maps' height — taller in full screen. */
  heightClass?: string;
  session: Session;
  run: Run;
  telemetry: Telemetry | null;
  history: History;
  ambient: string;
  setAmbient: (value: string) => void;
  start?: FlowStart;
}) {
  const flying = session.activity === "mission";
  const [chosen, setChosen] = useState<MissionView | null>(null);
  const [step, setStep] = useState<FlowStep>(flying ? 5 : start?.step ?? 1);
  // ④: the auto-corrected plan can fly (reported by FlightPlanCheck, live).
  const [flyable, setFlyable] = useState(false);
  const station = useStation(session.radio?.state === "connected" || session.session_id != null);
  const positioned = station?.connected === true && station.ready;

  /*
   * ONE SOURCE FOR THE CHOSEN MISSION (2026-12-05, the owner: "why does it
   * bring us back to the old mission when we tried to build a new one"). It
   * used to be pieced together from the session's last-flown mission, a
   * choice remembered on this machine and the Missions page's request, so an
   * old mission kept coming back. Now a mission is chosen only by picking it,
   * saving a new one in ① (MissionStep onUse), or the Missions page sending
   * one here — and the one in the air while it flies. Landing and the
   * session ending clear it.
   */
  const progress = session.mission;
  const landed = progress !== null && progress !== undefined && TERMINAL.includes(progress.state) && !flying
    && session.session_id !== null && answeredRun !== runKey(progress);
  const [, rerender] = useState(0);
  const answer = () => {
    if (progress) answeredRun = runKey(progress);
    setChosen(null);
    setFlyable(false);
    setStep(1);
    rerender((n) => n + 1);
  };
  // The Missions page's request is used ONCE: after "Run another" it must not
  // bring that mission back.
  const startUsed = useRef(false);
  useEffect(() => {
    const fromStart = !startUsed.current ? start?.missionId : undefined;
    const id = flying || landed ? progress?.id : fromStart;
    if (!id || chosen?.id === id) return;
    if (id === fromStart) startUsed.current = true;
    api.mission(id).then(setChosen).catch(() => undefined);
  }, [flying, landed, progress?.id, start?.missionId, chosen?.id]);
  // A session that ENDS (open → closed) leaves nothing chosen.
  const hadSession = useRef(session.session_id !== null);
  useEffect(() => {
    if (hadSession.current && session.session_id === null) {
      // However it ended (What next?, the flight strip, the agent), its landed
      // run is answered: the agent keeps `mission` after the session closes,
      // and the next session must not open on the old "What next?".
      if (progress) answeredRun = runKey(progress);
      setChosen(null); setFlyable(false); setStep(1);
    }
    hadSession.current = session.session_id !== null;
    // Only the session opening or closing re-runs this; `progress` is read as it is then.
  }, [session.session_id]);

  // A mission in the air pins the flow to Fly.
  useEffect(() => { if (flying) setStep(5); }, [flying]);

  const choose = (mission: MissionView) => {
    setChosen(mission);
    setFlyable(false);
    setStep(2);
  };

  const ready = checkComplete(session);
  const inFlight = flying ? "A mission is flying — the plan cannot change in the air." : null;
  const steps: StepState[] = [
    { step: 1, label: "Plan", done: chosen?.valid ?? false, blocked: inFlight,
      summary: chosen ? `${chosen.name} · ${chosen.points.length} point${chosen.points.length === 1 ? "" : "s"} · about ${formatDuration(chosen.estimated_duration_s)}` : "Choose a mission" },
    { step: 2, label: "Position", done: positioned,
      summary: positioned ? "Measured from where the drone sits" : "Measure the base stations from where the drone sits",
      blocked: inFlight ?? (!chosen ? "Choose a mission first." : null) },
    { step: 3, label: "Flyable space", done: positioned, summary: "Where the base stations reach, on the map",
      blocked: inFlight ?? (!chosen ? "Choose a mission first."
        : !positioned ? "Measure the drone's position first (②)." : null) },
    { step: 4, label: "Auto-correct", done: flyable,
      summary: flyable ? "The corrected path can fly" : "Check the path from where the drone is",
      blocked: inFlight ?? (!chosen ? "Choose a mission first."
        : !chosen.valid ? "The chosen mission has problems to fix."
        : !positioned ? "Measure the drone's position first (②)." : null) },
    { step: 5, label: "Fly", done: false, summary: "Start session → checks → confirm the area → Start mission",
      blocked: flying ? null
        : !chosen ? "Choose a mission first."
        : !flyable ? "The auto-corrected plan cannot fly yet — see ④." : null },
  ];

  const fullScreenButton = !full && onFullScreen && (
    <button type="button" onClick={onFullScreen} title="Plan with the whole window"
            className="min-h-9 shrink-0 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]">
      Full screen ⤢
    </button>
  );

  // In the air (redesign v3 page 5): no step row — only ⑤ could be open, and
  // its line ("Start session → checks → …") says nothing mid-flight. The map
  // is the section; Full screen stays, with Land and Stop in its bar.
  // Landed and not yet answered: only the flight's outcome and "What next?" —
  // no step list to carry on past it (2026-12-05).
  if ((flying || landed) && chosen) {
    return (
      <section aria-label={flying ? "Mission in the air" : "Flight done"} className="grid content-start gap-2">
        {flying && fullScreenButton && <div className="flex justify-end">{fullScreenButton}</div>}
        <FlyStep session={session} run={run} telemetry={telemetry} history={history} mission={chosen}
                 ambient={ambient} setAmbient={setAmbient} onPlanAnother={answer} heightClass={heightClass} />
      </section>
    );
  }

  return (
    <section aria-label="Mission" className="grid content-start gap-3">
      {/* In the air only ⑤ can be open (the others are blocked while a mission
          flies), so the flight is shown on its own — the map at the top. */}
      <StepList steps={flying ? steps.filter((x) => x.step === 5) : steps} current={step} onSelect={setStep}
                action={fullScreenButton}>
      {/* The Hover test sits above the mission list: flown instead of a mission. */}
      {step === 1 && (
        <MissionStep run={run} telemetry={telemetry} selectedId={chosen?.id ?? null} onUse={choose} chooseSaved onEditing={onEditing}
                     openEditor={start?.view === "edit" ? start.missionId : undefined} heightClass={heightClass}
                     aside={<HoverTestPanel session={session} run={run} ambient={ambient} setAmbient={setAmbient} />} />
      )}
      {step === 2 && <PositionStep session={session} run={run} onContinue={() => setStep(3)} />}
      {step === 3 && chosen && (
        <FlightPlanCheck mission={chosen} run={run} mode="space" onContinue={() => setStep(4)} />
      )}
      {step === 4 && chosen && (
        <FlightPlanCheck mission={chosen} run={run} mode="fit" onFlyable={setFlyable}
                         onContinue={() => setStep(5)} />
      )}
      {step === 5 && chosen && (flying || (ready && session.assisted)
        ? <FlyStep session={session} run={run} telemetry={telemetry} history={history} mission={chosen}
                   ambient={ambient} setAmbient={setAmbient} onPlanAnother={answer} heightClass={heightClass} />
        : <CheckStep session={session} run={run} mission={chosen} />)}
      </StepList>
    </section>
  );
}
