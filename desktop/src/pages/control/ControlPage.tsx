// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
// from design-rationale notes (dates and reasons kept); no code change.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A comment no longer points to the removed DPP switch;
// HealthTestPanel takes an optional footer under the result; the room temperature is a number
// and a °C/°F toggle, and Start motors waits for a valid one. Sign in's password has an eye button.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 pages 2–5: the motor test's button reads
// "Test motors again" once it has run; the Last flight row says when there is none yet; on a
// mission the Keys card says a movement key takes over, and the header row steps aside;
// page 6: Manual's Hover sits in the Keys card beside its height. Page 16: flightBlocked is shared
// with the Drone page's motor test.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: the page is Fly; the DPP switch moved to
// Settings and Recent sessions to Flights; Home's getting-started block can sit under the title.

// This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The Actions rail's End session is no longer red.

// This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). In Manual, once a flight has landed, the Gauge
// photos panel asks for the gauge photos and shows them read (GaugePhotos.tsx).

// This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). In Auto the Actions column drops to three
// buttons: the Hover demo moved to step ① as the Hover test, and the Auto settings
// panel no layout rendered is removed.

/**
 * Control: sign in, run the checks, confirm the area, then fly.
 *
 * TWO COLUMNS, above the `lg` breakpoint:
 *
 *   left   the console — how the drone is sitting, what we asked it to do, what
 *          it is reporting, what it can see, and where it is in the room
 *   right  the controls — the action rail, then whatever this step allows
 *
 * Below `lg` they stack, controls first: at the window's 720 px minimum width
 * (tauri.conf.json) two halves would be about 230 px each, which is unusable.
 * The controls are first in the DOM for that reason and ordered back to the
 * right on wide screens.
 *
 * The order of the flow is deliberate and the agent enforces it too — this page
 * only shows what is possible at each step:
 *
 *   signed out → idle → checks → confirm the area → ready → flying
 *
 * A flight that ends abnormally (a tumble, a guard, an emergency stop) puts
 * Retry in place of the flying controls: every check again, in this session,
 * before anything can fly — the drone holds its motors after a tumble.
 *
 * Manual shows arming and the keys; Auto's Hover test lives on its own page, in
 * step ① of the mission flow (auto/HoverTestPanel.tsx). Both run the same
 * checks and need the same confirmation, because the risk is the same.
 *
 * AUTO HAS ITS OWN LAYOUT (auto/AutoControl.tsx, since 2026-09-28): the Mission
 * flow — ① Plan → ② Position → ③ Flyable space → ④ Auto-correct → ⑤ Fly — on the left, where the operator works,
 * and the monitor on the right. Everything below this comment is Manual's, and
 * Auto reuses its panels (FlightDeck, Checklist, RetryPanel, HealthTestPanel,
 * Field) rather than copying them.
 */

import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import type { History, Run } from "@/App";
import { api, KEY_LABELS, type HealthTest, type Intent, type Session, type Telemetry } from "@/lib/agent";
import { ambientProblem, defaultAmbient } from "@/lib/tempUnit";
import { RoomTempField } from "@/components/TempUnit";
import { PasswordInput } from "@/components/PasswordInput";
import type { LogLine } from "@/lib/commandLog";
import { Button, Message, PageHeader, Panel, Spinner, StatusDot, TONE_COLOR } from "@/components/ui";
import { SplitPane } from "@/components/SplitPane";
import { useMediaQuery, WIDE } from "@/lib/useMediaQuery";
import { AutoControl } from "./auto/AutoControl";
import { DataPipelinePanel } from "./DataPipeline";
import { GaugePhotosPanel } from "./GaugePhotos";
import { ArrowFrame } from "./ArrowFrame";
import { arrowWords } from "@/lib/arrows";
import type { FlowStart } from "./auto/MissionFlow";
import { ConsolePane } from "./ConsolePane";
import { ManualMap } from "./ManualMap";
import { VitalsNow } from "./VitalsNow";
import { AttitudeIndicator } from "./AttitudeIndicator";
import { CommandLog } from "./CommandLog";

type Props = {
  /** Harness only: where the Auto flow opens (auto/MissionFlow.tsx). */
  autoStart?: FlowStart;
  session: Session | null;
  telemetry: Telemetry | null;
  history: History;
  intent: Intent;
  flying: boolean;
  run: Run;
  logLines: LogLine[];
  onClearLog: () => void;
  /** No longer shown (redesign v3: Sessions is under Flights in the sidebar). */
  onOpenSessions?: () => void;
  /** Fly's getting-started block (HomePage.tsx), shown under the title before a session. */
  intro?: ReactNode;
};

export function ControlPage({
  session, telemetry, history, intent, run, logLines, onClearLog,
  autoStart, intro,
}: Props) {
  // Below `lg` the two columns stack, so there is no divider to drag and the
  // split would be splitting nothing.
  const wide = useMediaQuery(WIDE);
  // Held here because two subtrees need them: the action rail, which starts a
  // flight, and the step panels, which set one up.
  const [height, setHeight] = useState("0.30");
  // The room temperature, as sent: "<number>C" or "<number>F", starting in
  // the window's unit (lib/tempUnit.ts) — never a bare number.
  const [ambient, setAmbient] = useState(() => defaultAmbient());

  if (session === null) {
    return <Spinner label="Connecting to the flight agent…" />;
  }

  const checking = session.state === "starting" || session.state === "checks_failed"
    || session.state === "awaiting_confirmation";
  const retry = session.state === "ready" && session.retry_required;
  const flyingNow = session.state === "ready" || session.state === "busy";
  const ready = session.state === "ready" && !session.retry_required;

  // The left column follows the session (redesign v3, the approved layout):
  // before one, getting started; while it checks, the checks; once ready, the room.
  const left = session.state === "signed_out" ? (
    <div className="grid content-start gap-5">
      <SignIn run={run} />
      {intro}
    </div>
  ) : checking || retry ? (
    <div className="grid content-start gap-5">
      {retry ? <RetryPanel run={run} /> : <Checklist session={session} run={run} />}
      {session.health_test && <HealthTestPanel result={session.health_test} />}
      <LogCard lines={logLines} onClear={onClearLog} />
    </div>
  ) : flyingNow ? (
    <div className={`flex min-w-0 flex-col ${wide ? "h-[calc(100vh-10rem)]" : "h-[46rem]"}`}>
      <ConsolePane telemetry={telemetry} history={history} logLines={logLines} onClearLog={onClearLog}
                   fill attitude={false}
                   map={<ManualMap session={session} telemetry={telemetry} history={history} run={run} />} />
    </div>
  ) : (
    <div className="grid content-start gap-5">
      {intro}
      <LogCard lines={logLines} onClear={onClearLog} />
    </div>
  );

  const right = (
    <div className="grid min-w-0 content-start gap-5">
      <LiveCard telemetry={telemetry} session={session} history={history} />
      {flyingNow && !retry && (
        <KeysCard intent={intent} mode={session.mode} session={session} run={run}>
          <ManualControls session={session} run={run}
                          ambient={ambient} setAmbient={setAmbient} height={height} setHeight={setHeight} />
        </KeysCard>
      )}
      {session.health_test && !checking && !retry && <HealthTestPanel result={session.health_test} />}
      {session.state === "ending" && (
        <Panel title="Ending the session">
          <Spinner label="Landing if needed, saving the flight, and uploading what is left…" />
        </Panel>
      )}
      {session.state !== "signed_out" && <LastFlight session={session} run={run} />}
    </div>
  );

  return (
    <div className="grid gap-5">
      {/* Fly (redesign v3): the title, the session in one line, and the four
          actions — the same ActionRail, laid out in a row. Sessions is
          under Flights. */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <PageHeader title="Fly" />
          <FlyStatus session={session} telemetry={telemetry} />
        </div>
        {/* In the air every action here is disabled, and Land and Emergency
            stop are in the strip above — so the row steps aside rather than
            showing dead buttons (redesign v3 pages 5–6). Manual's Hover moved
            to the Keys card, beside the height it flies to. */}
        {session.state !== "signed_out" && !AIRBORNE.includes(session.activity ?? "") && (
          <ActionRail layout="row" session={session} run={run} ready={ready} height={height} ambient={ambient} />
        )}
      </div>

      {/* Failed checks are already the status line and the Checks card; the
          agent's message is shown for everything else, as before. */}
      {/* A mission in the air: the agent's line is the progress card's title. */}
      {session.message && session.state !== "checks_failed" && session.activity !== "mission" && (
        <Message
          tone={session.retry_required ? "warning" : "idle"}
          text={session.message}
        />
      )}

      {session.mode === "auto" && session.state !== "signed_out" ? (
        <AutoControl
          session={session} telemetry={telemetry} history={history} intent={intent} run={run}
          logLines={logLines} onClearLog={onClearLog} wide={wide}
          height={height} ambient={ambient} setAmbient={setAmbient}
          start={autoStart}
        />
      ) : wide ? (
        // Side by side, with the divider the operator owns (as before).
        <SplitPane
          orientation="vertical"
          storageKey="dronedeck.split.fly"
          defaultFraction={0.62}
          label="Room and live readings"
          className="items-start gap-0"
          first={<div className="flex min-w-0 flex-1 flex-col pr-3">{left}</div>}
          second={<div className="flex min-w-0 flex-1 flex-col pl-3">{right}</div>}
        />
      ) : (
        // Stacked: the live readings first, so they are never below the fold.
        <div className="grid items-start gap-5">
          {right}
          {left}
        </div>
      )}
    </div>
  );
}

/** The session in one line under the title — the agent's state and, once
 *  checked, whether the position is trusted (its own verdict, Telemetry.positioned). */
function FlyStatus({ session, telemetry }: { session: Session; telemetry: Telemetry | null }) {
  const varXY = telemetry ? Math.max(telemetry.values["kalman.varPX"] ?? 0, telemetry.values["kalman.varPY"] ?? 0) : 0;
  const cm = varXY ? ` · uncertainty ${(Math.sqrt(varXY) * 100).toFixed(1)} cm` : "";
  const said: { tone: "good" | "warning" | "critical" | "idle"; text: string } =
    session.state === "checks_failed" ? { tone: "critical", text: "The drone will not arm" }
    : session.state === "starting" ? { tone: "idle", text: "Running the checks" }
    : session.state === "awaiting_confirmation" ? { tone: "warning", text: "Confirm the area is clear" }
    : session.state === "ready" && session.retry_required ? { tone: "warning", text: "Retry the checks" }
    : session.state === "ready" ? { tone: telemetry?.positioned ? "good" : "warning",
        text: `Ready · position ${telemetry?.positioned ? "trusted" : "not trusted"}${cm}` }
    : session.state === "busy" ? { tone: "good", text: `Flying${session.activity ? ` · ${session.activity}` : ""}` }
    : session.state === "ending" ? { tone: "idle", text: "Ending the session" }
    : session.state === "signed_out" ? { tone: "idle", text: "Signed out" }
    : { tone: "idle", text: "No session" };
  return (
    <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-sm font-medium">
      <StatusDot tone={said.tone}>{said.text}</StatusDot>
    </span>
  );
}

/** The window's command log as a card (the same CommandLog). */
export function LogCard({ lines, onClear }: { lines: LogLine[]; onClear: () => void }) {
  return (
    <Panel title="Log" bodyClassName="overflow-hidden rounded-b-xl">
      <div className="flex h-52 flex-col"><CommandLog lines={lines} onClear={onClear} /></div>
    </Panel>
  );
}

/** The last flight's results and photos: the same two panels, in one row that opens. */
function LastFlight({ session, run }: { session: Session; run: Run }) {
  return (
    <details className="group rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-2.5 text-[15px] font-semibold">
        {/* Says when there is nothing in it yet (redesign v3 page 3), from the
            agent's own record of the last flight to land. */}
        {session.processing?.last_flight_id ? "Last flight · results and photos" : "Last flight · none yet this session"}
        <span aria-hidden="true" className="text-[var(--muted)] transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="grid gap-4 border-t border-[var(--border)] p-3">
        <DataPipelinePanel session={session} run={run} />
        {!["manual", "program", "mission"].includes(session.activity ?? "") && (
          <GaugePhotosPanel session={session} label="Manual flight" />
        )}
      </div>
    </details>
  );
}

/**
 * The things an operator presses (four in Manual, three in Auto), always in
 * the same order and the same place, whatever step the session is on.
 *
 * A control that cannot act right now is DISABLED WITH THE REASON, never hidden
 * and never silently dead (WCAG 2.2 AA, and Apple HIG on the same point). The
 * old page hid each of these until its step arrived, which meant the operator
 * relearned the layout at every stage.
 *
 * Manual has a second slot — Start motors (Hover is in the Keys card once the
 * props turn, and this row is hidden in the air: v3 page 6) — because that is
 * how Manual flies. Auto has three buttons (2026-11-20): its Hover test moved
 * to step ① of the mission flow (auto/HoverTestPanel.tsx), beside its own
 * settings, and a slot that never acts in Auto would only be clutter.
 */
/** Why a flight or the motor test cannot start now — the agent's own
 *  constraints, in order; null when it can. Shared by Fly's header and the
 *  Drone page's motor test (redesign v3 page 16), so both give one reason. */
export function flightBlocked(session: Session): string | null {
  if (session.state === "signed_out") return "Sign in first — flights are recorded against a person.";
  if (session.state === "idle") return "Start the session first.";
  if (session.state === "starting") return "The checks are still running.";
  if (session.state === "checks_failed") return "The checks did not pass.";
  if (session.state === "awaiting_confirmation") return "Confirm the area is clear first.";
  if (session.state === "ending") return "The session is ending.";
  if (session.retry_required) return "Retry the checks — the last flight ended early.";
  if (session.state === "busy") return "The drone is already flying. Land it first.";
  return null;
}

function ActionRail({ session, run, ready, height, ambient, layout = "column" }: {
  /** "row": Fly's header (redesign v3); "column": the old rail. Same buttons, same rules. */
  layout?: "row" | "column";
  session: Session;
  run: Run;
  ready: boolean;
  height: string;
  ambient: string;
}) {
  const busy = session.state === "busy";
  const inSession = !["signed_out", "idle"].includes(session.state);

  const flightReason = () => flightBlocked(session);

  // Manual's second slot. Once the props turn the header steps aside, and
  // Hover lives in the Keys card beside its height (ManualControls, v3 page 6).
  void height;
  const modeSlot: RailAction | null = session.mode === "auto"
    ? null
    : {
        label: "Start motors",
        variant: "primary",
        disabled: !ready || ambientProblem(ambient) !== null,
        reason: flightReason() ?? ambientProblem(ambient),
        onClick: () => void run(() => api.armManual(ambient), "Start motors"),
      };

  const actions: RailAction[] = [
    {
      label: session.activity === "health_test"
        ? "Testing…"
        // "Test motors again", not "Test again" (redesign v3 page 2): it sits
        // near the Checks card's Retry, which re-runs every check — a different act.
        : session.health_test ? "Test motors again" : "Battery & motor test",
      disabled: !ready,
      reason: flightReason(),
      // ONE trigger, because the agent runs both tests in one call
      // (POST /session/health-test). Two buttons that fired the same request
      // would be a lie; the results below are split into two tiles instead.
      onClick: () => void run(api.healthTest, "Battery & motor test"),
    },
    ...(modeSlot ? [modeSlot] : []),
    {
      label: session.state === "starting" ? "Starting…" : "Start session",
      variant: "start",
      icon: POWER_ICON,
      disabled: session.state !== "idle",
      reason: session.state === "signed_out"
        ? "Sign in first — flights are recorded against a person."
        : inSession ? "A session is already running." : null,
      onClick: () => void run(api.start, "Start session"),
    },
    {
      label: "End session",
      // Not red (2026-11-29): a normal finish, not an emergency (FlightStrip.tsx).
      variant: "secondary",
      disabled: !inSession || busy || session.state === "ending",
      reason: !inSession
        ? "No session is running."
        : busy ? "Land the drone first (L)." : null,
      onClick: () => void run(api.endSession, "End session"),
    },
  ];

  return (
    <div className={layout === "row" ? "flex flex-wrap items-center justify-end gap-2" : "grid content-start gap-1"}>
      {actions.map((action) => (
        <RailButton
          key={action.label}
          row={layout === "row"}
          variant={action.variant ?? "secondary"}
          icon={action.icon}
          disabled={action.disabled}
          title={action.disabled ? action.reason ?? undefined : undefined}
          onClick={action.onClick}
        >
          {action.label}
        </RailButton>
      ))}
      {/* The flying action's reason is SHOWN, not only a tooltip: it is the
          line that explains why nothing happens (2026-10-01). */}
      {modeSlot?.disabled && modeSlot.reason && (
        <p role="status" className={layout === "row" ? "basis-full text-right text-xs text-[var(--muted)]" : "mt-1 border-l-2 pl-2 text-xs"}
           style={layout === "row" ? undefined : { borderColor: TONE_COLOR.warning }}>
          {modeSlot.reason}
        </p>
      )}
    </div>
  );
}

/**
 * A rail button: 32 px, not the shared Button's 44.
 *
 * WCAG 2.2 AA's target minimum is 24x24 (2.5.8); 44 is the AAA figure. These
 * are wide, in a column, with nothing adjacent to mis-hit, and the height
 * bought back is what the checks below needed. Land and Emergency stop keep
 * their 44 px in the flight strip — those are the ones reached for in a hurry.
 */
function RailButton({ children, onClick, variant = "secondary", disabled, title, icon, row = false }: {
  row?: boolean;
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "start" | "danger";
  disabled?: boolean;
  title?: string;
  icon?: ReactNode;
}) {
  const styles = {
    primary: "bg-[var(--primary)] text-[var(--on-primary)] border-transparent",
    secondary: "border-[var(--border)] text-[var(--foreground)]",
    start: "border-[var(--status-good)] bg-[var(--status-good)] text-[var(--on-primary)] font-semibold",
    danger: "border-[var(--status-critical)] bg-[var(--status-critical)] text-[var(--on-critical)] font-bold",
  }[variant];
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} title={title}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 border font-medium disabled:cursor-not-allowed disabled:border-[var(--border)] disabled:bg-transparent disabled:text-[var(--muted)] disabled:opacity-40 ${
        row ? "min-h-10 rounded-lg px-4 text-sm" : "min-h-8 w-full rounded-md px-2 text-xs"} ${styles}`}
    >
      {icon}
      {children}
    </button>
  );
}

type RailAction = {
  label: string;
  onClick: () => void;
  disabled: boolean;
  reason?: string | null;
  variant?: "primary" | "secondary" | "start" | "danger";
  icon?: ReactNode;
};

/** The IEC power symbol — the one glyph everyone already reads as "on". */
const POWER_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0"
       fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
    <path d="M12 3v9" />
    <path d="M6.6 6.6a7.5 7.5 0 1010.8 0" />
  </svg>
);

// ── steps ────────────────────────────────────────────────────────────

export function SignIn({ run }: { run: Run }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await run(() => api.signIn(email, password), `Sign in as ${email}`);
    setBusy(false);
  };

  return (
    <Panel
      title="Sign in"
      note="Flights are recorded against the person who flew them, so the drone will not arm until someone is signed in. Use your DroneDeck account."
    >
      <form onSubmit={submit} className="grid max-w-sm gap-3">
        <label className="grid gap-1 text-sm">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
            className="min-h-10 border border-[var(--border)] bg-[var(--surface-2)] px-3"
          />
        </label>
        {/* The eye shows what was typed (components/PasswordInput.tsx). The
            label names the input by id: a label wrapping it would also wrap
            the eye button. */}
        <div className="grid gap-1 text-sm">
          <label htmlFor="sign-in-password">Password</label>
          <PasswordInput
            id="sign-in-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            className="min-h-10 border border-[var(--border)] bg-[var(--surface-2)] px-3"
          />
        </div>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          Needs internet. Flights recorded offline upload later.
        </p>
      </form>
    </Panel>
  );
}

export function Checklist({ session, run }: { session: Session; run: Run }) {
  const failed = session.state === "checks_failed";
  const awaiting = session.state === "awaiting_confirmation";
  // A positioning problem no longer blocks the flight — it costs the drone its
  // height hold. The operator is told exactly that, in the button they press.
  const unassisted = !session.assisted;

  return (
    <Panel
      title="Checks"
      note={session.state === "starting" ? "Keep the drone still while these run." : undefined}
      action={failed ? (
        session.session_id
          ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void run(api.retry, "Retry the checks")}>Retry</Button>
              <ResetDroneButton run={run} />
            </div>
          )
          : <Button onClick={() => void run(api.start, "Start session")}>Try again</Button>
      ) : undefined}
    >
      {awaiting && (
        // NO TICK BOXES. The button IS the acknowledgement.
        //
        // The agent requires `accept_unassisted` and refuses confirm_area
        // without it (session.py:545) — that requirement has not moved. What
        // changed is how the window obtains it. Its own docstring says the
        // operator decides "having been told it", and a button whose LABEL
        // states what is being accepted, under the warning that states why, is
        // that consent in one deliberate act instead of two. The old first box
        // ("the area is clear") gated nothing server-side at all and is now
        // simply what pressing the button means.
        //
        // The label must keep carrying the consequence. A generic "Continue"
        // here would be the UI accepting on the operator's behalf.
        //
        // ABOVE the checks, button on its first line (2026-09-24): at the foot
        // of the list it fell below the fold, and it is the one thing to press.
        // Styled as a check row — left rule, same surface — so the panel reads
        // as one list.
        <div className="mb-3 grid gap-2 border-l-2 border-[var(--status-warning)] bg-[var(--surface-2)] px-3 py-3">
          <p className="text-sm font-semibold leading-snug">
            {session.mode === "auto"
              ? "Drone on the floor and level, area clear above and around, everyone nearby warned."
              : "Drone level, area clear above and around, everyone nearby warned."}
          </p>
          {session.mode === "auto" && (
            // A mission's heights are measured from where the drone takes off
            // (CLAUDE.md invariant 4). Set down on a bench since the flight
            // now starts wherever the drone is (auto-control.txt), every point
            // — and the ceiling guard's idea of the ceiling — would ride up by
            // the bench's height, and no stored floor can catch it: the same
            // room's floor read 0.85–1.40 m across sessions.
            <p className="text-xs leading-relaxed">
              Heights are measured from where it takes off — not from a table or bench.
            </p>
          )}
          {unassisted && (
            <>
              {/* WHY, FIRST (2026-10-24): a manual flight went up on the
                  barometer, bounced by over a metre, and nothing on screen had
                  said the stations were not seen. The agent's own words. */}
              {session.unassisted_reason && (
                <p className="text-xs leading-relaxed"><strong>No base station position.</strong> {session.unassisted_reason}</p>
              )}
              <p className="text-xs leading-relaxed">
                <strong>It cannot catch itself.</strong> No base stations: height from the
                barometer, drifting tens of centimetres. No position hold, no drift
                landing. Manual only.
              </p>
            </>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {unassisted && (
              // Looking again is the first choice: barometer flight is the
              // deliberate one (design review, 2026-10-24).
              <Button variant="primary" onClick={() => void run(api.retry, "Look for the base stations again")}>
                Look again for the base stations
              </Button>
            )}
            <Button
              variant={unassisted ? "secondary" : "primary"}
              onClick={() => void run(
                () => api.confirmArea(unassisted),
                unassisted ? "Confirm the area — flying by eye" : "Confirm the area",
              )}
            >
              {unassisted
                ? "Fly on the barometer — I am flying it by eye"
                : "Confirm the area is clear"}
            </Button>
          </div>
        </div>
      )}

      {/* One row per check, the glyph carrying the verdict at a fixed width so
          a check finishing never reflows the ones below it. The detail is the
          AGENT'S OWN words — it is the sentence that says what to do. */}
      <ol className="grid">
        {[...session.checks].reverse().map((check) => (
          <li
            key={check.key}
            className="grid grid-cols-[1.5rem_8rem_minmax(0,1fr)] items-start gap-x-3 border-t border-[var(--border)] py-2.5 text-sm first:border-t-0"
          >
            <span aria-hidden="true"
                  className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[var(--on-primary)]"
                  style={{ background: check.status === "passed" ? "var(--status-good)"
                    : check.status === "failed" ? "var(--status-critical)"
                    : check.status === "warning" ? "var(--status-warning)" : "var(--border)" }}>
              {check.status === "passed" ? "✓" : check.status === "failed" ? "✕"
                : check.status === "warning" ? "!" : "·"}
            </span>
            <span className="font-semibold capitalize">{check.label.toLowerCase()}</span>
            <span className="min-w-0 wrap-anywhere leading-relaxed text-[var(--muted)]">
              {check.detail || (check.status === "running" ? "Checking…" : "")}
              <span className="sr-only"> — {check.status}</span>
            </span>
          </li>
        ))}
        {session.checks.length === 0 && (
          <li className="px-2 py-1.5"><Spinner label="Connecting to the drone…" /></li>
        )}
      </ol>

    </Panel>
  );
}

// ── after an abnormal end ────────────────────────────────────────────

export function RetryPanel({ run }: { run: Run }) {
  return (
    <Panel
      title="Check the drone again"
      note="The last flight ended early. After a tumble the drone holds its motors at zero, so a flight started now could report flying with nothing turning."
    >
      <div className="grid gap-4">
        <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
          <li>Pick the drone up and look it over: propellers seated, nothing bent or loose, every deck pressed down on its pins.</li>
          <li>Stand it level on a flat surface, clear of anything it could hit.</li>
          <li>Press Retry. It frees the motors if the drone locked them, then runs every check again — the same steps as a new session, in this one.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void run(api.retry, "Retry the checks")}>
            Retry
          </Button>
          <ResetDroneButton run={run} />
        </div>
      </div>
    </Panel>
  );
}

/** The hard switch: motors off, the drone restarted over the radio, and every
 *  check run again — the session carries on, standing where a new one stands
 *  after its checks. A restart is the only thing that clears what a crash can
 *  leave behind in the drone (a latched motor lock, a deck not detected: decks
 *  are only detected at power-on). ~10 s: restart, reconnect, checks. */
export function ResetDroneButton({ run }: { run: Run }) {
  return (
    <Button onClick={() => void run(api.resetDrone, "Reset drone")}>
      Reset drone
    </Button>
  );
}

// ── battery & motor test ─────────────────────────────────────────────

/**
 * The result of the drone's own two ground tests.
 *
 * Its trigger is in the action rail. The agent runs both tests in a single
 * call, so there is one button and TWO result tiles — the split the operator
 * wants is in the reading, not in the request.
 */
export function HealthTestPanel({ result, footer }: {
  result: HealthTest;
  /** Under the result, inside the card — Set up & health's "Test again on Fly". */
  footer?: ReactNode;
}) {
  const failed = new Set(result.motors.failed);
  return (
    <Panel
      title="Battery & motor test"
      action={
        <StatusDot tone={result.ok ? "good" : "critical"}>
          {result.ok ? "Passed"
            : result.motors.failed.length
              ? `Did not pass · motor${result.motors.failed.length > 1 ? "s" : ""} ${result.motors.failed.join(", ")}`
              : "Did not pass"}
        </StatusDot>
      }
    >
      {/* Two columns by the PANEL's width, not the window's (2026-09-29): in
          Manual's right column at a 1024 px window, `sm:` split a 250 px panel
          in two and "M1 passed" ran into "M2 failed". */}
      <div className="@container">
      <div className="grid gap-3 @md:grid-cols-2">
        <div className="border border-[var(--border)] bg-[var(--surface-2)] p-3">
          <h3 className="eyebrow">Motors</h3>
          <ul className="mono mt-2 grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-1.5 text-xs">
            {[1, 2, 3, 4].map((motor) => (
              <li key={motor}>
                <StatusDot tone={failed.has(motor) ? "critical" : "good"}>
                  {`M${motor} ${failed.has(motor) ? "failed" : "passed"}`}
                </StatusDot>
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-[var(--border)] bg-[var(--surface-2)] p-3">
          <h3 className="eyebrow">Battery</h3>
          {result.battery ? (
            <div className="mt-2 grid gap-1 text-xs">
              <StatusDot tone={result.battery.passed ? "good" : "critical"}>
                {result.battery.passed ? "Holds up under load" : "Sags too far under load"}
              </StatusDot>
              <p className="mono text-[var(--muted)]">
                Sagged {result.battery.sag_v.toFixed(2)} V
                {result.battery.idle_vbat !== null && ` from ${result.battery.idle_vbat.toFixed(2)} V at rest`}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs">
              <StatusDot tone="warning">{result.battery_error ?? "No result"}</StatusDot>
            </p>
          )}
        </div>
      </div>
      {footer && <div className="mt-3">{footer}</div>}
      </div>
    </Panel>
  );
}

// ── auto ─────────────────────────────────────────────────────────────

export function Field({
  label, value, onChange, hint, ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="grid gap-1 text-xs">
      <span className="eyebrow">{label}</span>
      <input
        {...input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // w-full: an input's intrinsic width is about 20 characters, wider
        // than the narrow cells these sit in — at the Fly step it ran under
        // the Start button beside it (harness, 2026-09-28).
        className="mono min-h-10 w-full min-w-0 border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-sm"
      />
      {hint && <span className="text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

// ── manual ───────────────────────────────────────────────────────────

/** Activities with the drone in the air (or its props turning). */
const AIRBORNE = ["manual", "program", "mission"];

function ManualControls({ session, run, ambient, setAmbient, height, setHeight }: {
  session: Session;
  run: Run;
  ambient: string;
  setAmbient: (v: string) => void;
  /** The height the Hover button beside it flies to. */
  height: string;
  setHeight: (v: string) => void;
}) {
  const armed = session.activity === "manual";
  const assisted = session.assisted;

  const note = assisted
    ? armed
      ? "Hold W to rise, or press Hover. Letting go holds the height."
      : "Start motors idles the propellers. Hold W to take off."
    : armed
      ? "Barometer height only — no position hold. Hold W to rise; use the arrows to correct drift."
      : "No base stations: height from the barometer. Start motors idles the propellers; hold W to lift off.";

  return (
    <>
      {!assisted && session.unassisted_reason && (
        <Message tone="warning" text={`No base stations — height from the barometer, no position hold. ${session.unassisted_reason}`} />
      )}

      <div className="grid gap-2">
        <p className="text-xs text-[var(--muted)]">{note}</p>
        {armed ? (
          // Hover beside the height it flies to (redesign v3 page 6; it was the
          // header's "Hover at N m"). The height itself is the Live card's —
          // shown once; without base stations the warning above says it is
          // the barometer's. No End session here: it is disabled in the air.
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-28">
              <Field label="Hover to (m)" value={height} onChange={setHeight}
                     type="number" step="0.05" min="0.1"
                     max={assisted ? "1" : "0.8"} />
            </div>
            {/* NOT the Auto hover test: it asks the manual controller for the
                climb W asks for, so it works on the barometer — the state this
                drone is usually in. */}
            <Button variant="primary" onClick={() => void run(
              () => api.holdManual(Number(height)), `Hover at ${height} m`)}>
              Hover
            </Button>
            <p className="pb-2.5 text-sm text-[var(--muted)]">
              <kbd>L</kbd> lands.
            </p>
          </div>
        ) : (
          <div className="grid max-w-[16rem] gap-3">
            <RoomTempField ambient={ambient} setAmbient={setAmbient} />
          </div>
        )}
      </div>
    </>
  );
}

/**
 * The vitals and the keys — the two things that must be on screen while the
 * drone is in the air, in the RIGHT column, above the scroll.
 *
 * IT SITS OUTSIDE THE SCROLLING AREA because scrolling counts as hidden. This
 * was a panel below the action rail, the checks and the mode controls, which
 * meant the bindings could be off screen at the moment the drone was flying;
 * then it was a full-width strip above both columns, which cost the console the
 * vertical room the command log needed. Here it is always visible and costs the
 * left column nothing.
 *
 * Laid out for a NARROW column: the vitals in three columns of two, the two key
 * clusters side by side beneath them, and Land beside those. At the widths this
 * column actually gets — roughly 400 px at a 1280 px window — a single row of
 * everything would wrap into nonsense.
 *
 * THE CAPS ARE NOT BUTTONS AND MUST NOT BECOME BUTTONS. The window reports which
 * keys are *held* and the agent runs the 50 Hz loop from that; a click has no
 * hold, so a clickable key would either do nothing or need a second control path
 * into the flight loop. They light from `intent`, which is the same state the
 * agent is being sent — so a cap lit here is a key the drone knows about.
 */
export function FlightDeck({ intent, mode, telemetry, session, run, ready, height, ambient, history }: {
  /** For the vitals' 10-second traces (redesign v3). */
  history?: History;
  intent: Intent;
  mode: Session["mode"];
  telemetry: Telemetry | null;
  session: Session | null;
  run: Run;
  ready: boolean;
  height: string;
  ambient: string;
}) {
  // Redesign v3: the deck is two cards — what the drone reports, and the keys.
  // The actions moved to the page header (ActionRail layout="row").
  void ready; void height; void ambient;
  return (
    <div className="grid min-w-0 content-start gap-4">
      <LiveCard telemetry={telemetry} session={session} history={history} />
      <KeysCard intent={intent} mode={mode} session={session} run={run} />
    </div>
  );
}

/**
 * "Live from the drone" (redesign v3): every vital with its 10-second trace,
 * then the attitude dial and compass — the numbers the team watches settle.
 * Whether the position is trusted is the agent's own word (Telemetry.positioned).
 */
export function LiveCard({ telemetry, session, history }: {
  telemetry: Telemetry | null;
  session: Session | null;
  history?: History;
}) {
  return (
    <section aria-label="Live from the drone" className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Live from the drone</h2>
        {telemetry && (
          <span className="text-xs font-medium">
            <StatusDot tone={telemetry.positioned ? "good" : "warning"}>
              {telemetry.positioned ? "Position trusted" : "Position not trusted"}
            </StatusDot>
          </span>
        )}
      </div>
      <VitalsNow telemetry={telemetry} session={session} history={history} />
      <AttitudeIndicator telemetry={telemetry} compact />
    </section>
  );
}

/**
 * The keys, lit while held, and how the arrows fly (redesign v3: its own card).
 * In Auto the movement keys reach nothing — shown dimmed and said so; L lands
 * in both modes. `children` is Manual's own controls (room temp; Hover to and Hover).
 */
export function KeysCard({ intent, mode, session, run, children }: {
  intent: Intent;
  mode: Session["mode"];
  session: Session | null;
  run: Run;
  children?: ReactNode;
}) {
  const land = KEY_LABELS.find((b) => b.keys.every((k) => !k.field));
  const movementLive = mode === "manual";
  // A mission in the air: any movement key takes the drone back (FlyStep's
  // "interrupted" outcome). Saying "inactive" here was the opposite of what the
  // drone does (redesign v3 page 5), so the keys read live while it flies.
  const missionAir = mode === "auto" && session?.activity === "mission";
  return (
    <section aria-label="Keys" className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      {missionAir
        ? <p className="text-xs font-medium">Any movement key takes over · <kbd>L</kbd> lands</p>
        : !movementLive && <p className="text-xs text-[var(--muted)]">Keys are inactive in Auto · L lands</p>}
      <div className={`flex flex-wrap items-start gap-x-5 gap-y-3 ${movementLive || missionAir ? "" : "opacity-45"}`}>
        <Cluster caption="Height · rotation">
          <div className="grid w-max grid-cols-3 gap-1">
            <span />
            <Cap label="W" field="up" intent={intent} />
            <span />
            <Cap label="A" field="yaw_left" intent={intent} />
            <Cap label="S" field="down" intent={intent} />
            <Cap label="D" field="yaw_right" intent={intent} />
          </div>
        </Cluster>
        <Cluster caption={movementLive && session ? `Position · ${arrowWords(session.controls, session.assisted).short}` : "Position"}>
          <div className="grid w-max grid-cols-3 gap-1">
            <span />
            <Cap label="↑" field="forward" intent={intent} />
            <span />
            <Cap label="←" field="left" intent={intent} />
            <Cap label="↓" field="back" intent={intent} />
            <Cap label="→" field="right" intent={intent} />
          </div>
        </Cluster>
        {land && (
          <Cluster caption="Down">
            <Cap label="L" intent={intent} wide />
          </Cluster>
        )}
      </div>
      {/* Which way the arrows go — never along the nose. */}
      {movementLive && session && <ArrowFrame session={session} run={run} />}
      {children && <div className="border-t border-[var(--border)] pt-3">{children}</div>}
    </section>
  );
}

function Cluster({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <p className="text-xs font-medium text-[var(--muted)]">{caption}</p>
      {children}
    </div>
  );
}

/** A key cap. Square, and lit while the key is held. */
function Cap({ label, field, intent, wide = false }: {
  label: string;
  field?: keyof Intent;
  intent: Intent;
  wide?: boolean;
}) {
  const held = field ? intent[field] : false;
  return (
    <kbd
      className={`mono inline-flex h-10 items-center justify-center rounded-md border border-b-[3px] text-sm font-semibold ${
        wide ? "w-20" : "w-10"
      } ${
        held
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
          : "border-[var(--border)] bg-[var(--surface-2)]"
      }`}
    >
      {label}
      {/* The lit cap is the only on-screen sign that a key registered, so the
          state has to reach a screen reader as words. Not aria-pressed: this is
          not a button, and aria-pressed on a <kbd> is invalid. */}
      {held && <span className="sr-only"> held</span>}
    </kbd>
  );
}


