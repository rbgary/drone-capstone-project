// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 1: the whole window is the
// wordmark and what it is waiting for, in place of a skeleton of the old Home.

/**
 * What the window shows before it knows anything.
 *
 * Two things are unknown when the app opens: whether the flight agent is up
 * (it starts alongside the window) and whether the saved sign-in still works
 * (a network call). Rendering the signed-out page in that gap told the operator
 * "not signed in", then swapped it for their account a second later.
 *
 * Redesign v3 (2026-12-02): the whole window, not a page inside the shell —
 * the sidebar and strip have nothing true to say yet. It still names which of
 * the two waits it is in, still says when that is taking too long, and carries
 * the shell's one message that matters at startup: why the agent stopped, and
 * where its log is. Without that, an agent that dies on launch would leave the
 * operator watching a spinner forever.
 */

import { useEffect, useState } from "react";
import { Message, Spinner } from "@/components/ui";
import { Wordmark } from "@/components/Wordmark";

/** How long to wait before saying that this is taking longer than it should. */
const PATIENCE_MS = 12000;

export function StartupPage({ connected, agentExit = null, logPath = null, error = null }: {
  connected: boolean;
  /** Why the agent is not running, from the shell (lib.rs) — null while it may still start. */
  agentExit?: string | null;
  logPath?: string | null;
  /** A command that failed during startup (App.tsx `run`). */
  error?: string | null;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  // The agent stopped: say why, instead of a spinner that will never finish.
  const exited = !connected && agentExit != null;

  return (
    <div className="flex h-screen items-center justify-center bg-[var(--background)] px-4 text-[var(--foreground)]">
      <div className="grid w-full max-w-md justify-items-center gap-4">
        <Wordmark />

        {!exited && (
          // Spinner is the live region: it announces which wait this is.
          <Spinner label={connected ? "Signing you back in…" : "Starting the flight agent on this computer…"} />
        )}

        {exited && (
          <Message
            tone="critical"
            // The shell's sentence already says the agent stopped (lib.rs).
            text={`${agentExit}` +
              (logPath ? ` Log file: ${logPath}` : "")}
          />
        )}

        {slow && !exited && (
          <Message
            tone="warning"
            text={
              connected
                ? "Signing back in is taking longer than usual. Check this computer's internet connection — you can still sign in by hand once this clears."
                : "The flight agent has not answered. It may not have started, or another copy of DroneDeck may already be running. Quit any other copy and reopen this window."
            }
          />
        )}

        {error && <Message tone="critical" text={error} />}
      </div>
    </div>
  );
}
