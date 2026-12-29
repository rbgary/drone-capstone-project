"use client";

// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Plain words, as in the desktop app: no address or URI shown to the operator.

import { useCallback, useEffect, useState } from "react";

const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://127.0.0.1:8765";

type AgentStatus = {
  drone_connected: boolean;
  uri: string | null;
  busy: boolean;
  current: string | null;
  manual_state: string | null;
};

type State =
  | { kind: "checking" }
  | { kind: "absent" }
  | { kind: "running"; status: AgentStatus | null; checkedAt: Date };

/**
 * Whether the agent is reachable from this browser, and what it can see.
 *
 * Asks the agent itself (`/health`, then `/status`) rather than inferring from
 * anything stored — the running system is the authority. Checked when the page
 * opens and on demand, not polled. `/status` reports the agent's session; it does
 * not scan the radio.
 */
export function AgentReachability() {
  const [state, setState] = useState<State>({ kind: "checking" });

  const check = useCallback(async () => {
    setState({ kind: "checking" });
    try {
      const health = await fetch(`${AGENT_URL}/health`, { signal: AbortSignal.timeout(2000) });
      if (!health.ok) throw new Error();
    } catch {
      setState({ kind: "absent" });
      return;
    }
    try {
      const response = await fetch(`${AGENT_URL}/status`, { signal: AbortSignal.timeout(8000) });
      const status = response.ok ? ((await response.json()) as AgentStatus) : null;
      setState({ kind: "running", status, checkedAt: new Date() });
    } catch {
      setState({ kind: "running", status: null, checkedAt: new Date() });
    }
  }, []);

  useEffect(() => {
    // Checking on mount is the point of the panel; the result lands asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  const rows: { label: string; value: string; tone?: "good" | "warning" | "critical" | "idle" }[] =
    // Not running here is normal on any computer but the drone's laptop: grey, not red.
    state.kind === "checking"
      ? []
      : state.kind === "absent"
        ? [{ label: "DroneDeck app", value: "Not running on this computer", tone: "idle" }]
        : [
            { label: "DroneDeck app", value: "Running on this computer", tone: "good" },
            ...(state.status
              ? [
                  {
                    label: "Drone",
                    value: state.status.drone_connected
                      ? "Connected"
                      : "Not connected. Check the radio is plugged in and the drone is on.",
                    tone: state.status.drone_connected ? ("good" as const) : ("warning" as const),
                  },
                  {
                    label: "Activity",
                    value: state.status.busy ? "Busy" : "Idle",
                  },
                ]
              : [{ label: "Drone", value: "The app did not say how the drone is", tone: "warning" as const }]),
          ];

  const icon = { good: "●", warning: "▲", critical: "■", idle: "○" } as const;

  return (
    <div className="space-y-4">
      {state.kind === "checking" ? (
        <p role="status" aria-live="polite" className="text-sm text-[var(--muted)]">
          Looking for the DroneDeck app on this computer…
        </p>
      ) : (
        <dl className="space-y-3" role="status" aria-live="polite">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
              <dt className="text-sm text-[var(--muted)]">{row.label}</dt>
              <dd className="flex items-start gap-2 text-sm font-medium">
                {row.tone && (
                  <span aria-hidden="true" style={{ color: row.tone === "idle" ? "var(--muted)" : `var(--status-${row.tone})` }}>
                    {icon[row.tone]}
                  </span>
                )}
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {state.kind === "absent" && (
        <p className="text-sm text-[var(--muted)]">
          That is normal unless this is the laptop with the radio. On that laptop, open the
          DroneDeck app and check again.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void check()}
          disabled={state.kind === "checking"}
          className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-medium disabled:opacity-50"
        >
          {state.kind === "checking" ? "Checking…" : "Check again"}
        </button>
        {state.kind === "running" && (
          <span className="text-xs text-[var(--muted)]">
            Checked {state.checkedAt.toLocaleTimeString()}
          </span>
        )}
      </div>
    </div>
  );
}
