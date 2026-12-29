// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The last button reads "Open the mission report" and opens the flight's Report tab.

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 9: the photos-read notice is coloured by the
// worst result and waits for the drone to land; pages 7–8: the window is rounded with a 1 px amber
// border and says the flight keys are paused.
// Page 11: no all-caps labels — sentence case at 12 px.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: View results in the reading window; a batch closed
// while still being read is watched and announced when done; shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

// This file was created on 11/29/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). After every mission or Manual flight lands, a dialog
// that cannot be missed requires the inspection photos (gauges, lights or any other part),
// then shows them being read.

/**
 * GAUGE PHOTOS ARE REQUIRED — the dialog that asks for them.
 *
 * Every mission and Manual flight that lands owes its gauge photos (the agent
 * records it as the flight lands: gauge_uploads.py, GET /gauge/owed; a Hover
 * test owes none). While any are owed and the drone is on the ground, this
 * dialog covers the whole app, on any page:
 *
 *   • there is NO "Later": Escape does nothing and the backdrop is inert, so
 *     the only ways out are Upload photos, or "No photos for this flight"
 *     with a written reason — discouraged, and recorded on the audit trail
 *     against the operator's name (owner, 2026-11-29);
 *   • it survives ending the session and restarting the app: what is owed is
 *     kept by the agent, not by this window;
 *   • NO OS notification asks for them (owner, 2026-11-29): the dialog enforces it —
 *     the operator must come back to the window to do anything else — and the
 *     app should behave the same on every machine, without a permission ask.
 *     (One is sent when a batch closed while still being read is finished and
 *     DroneDeck is not in front: announcePhotosRead.)
 *
 * After the upload it stays open to show the photos being read (a bar, n of
 * N) and each photo's result, until Done. The same results stay on Fly
 * (GaugePhotos.tsx, the panel).
 */

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { api, type GaugeBatch, type GaugeOwed, type Session } from "@/lib/agent";
import { formatTime } from "@/lib/format";
import { BatchView, GaugeSteps, errorText, inProgress, useBatch, useGaugeUpload } from "@/pages/control/GaugePhotos";
import { announcePhotosRead } from "@/lib/os-notify";
import { Button, Message, StatusDot } from "@/components/ui";

/** How often the agent is asked, besides every landing and session change. */
const OWED_POLL_MS = 10_000;

export function GaugePhotosRequired({ session, connected, flying, onViewResults }: {
  session: Session | null;
  connected: boolean;
  flying: boolean;
  /** Redesign v3: open the flight these photos follow (App.tsx). */
  onViewResults?: (batch: GaugeBatch) => void;
}) {
  const signedIn = session !== null && session.state !== "signed_out";
  const [owed, setOwed] = useState<GaugeOwed[]>([]);
  const [uploaded, setUploaded] = useState<GaugeBatch | null>(null);
  // Redesign v3: a batch whose window was closed while it was still being read
  // is watched here, the same way the window watched it (useBatch), and a
  // notice says when it is done. Nothing about uploading or reading changes.
  const [watching, setWatching] = useState<GaugeBatch | null>(null);
  const [finished, setFinished] = useState<GaugeBatch | null>(null);
  const watched = useBatch(watching);
  useEffect(() => {
    if (!watched || inProgress(watched)) return;
    setWatching(null);
    setFinished(watched);
  }, [watched]);
  // Held while the drone is in the air (redesign v3 page 9): the corner is
  // where the in-flight layout keeps the keys and Hover. Shown, and announced
  // to the computer, once it is back on the ground.
  useEffect(() => {
    if (finished && !flying) void announcePhotosRead(finished, readSummary(finished));
  }, [finished, flying]);
  const close = (live: GaugeBatch) => {
    if (inProgress(live)) setWatching(live);
    setUploaded(null);
    void load();
  };

  const load = useCallback(async () => {
    if (!connected || !signedIn) {
      setOwed([]);
      return;
    }
    try {
      setOwed((await api.gaugeOwed()).owed);
    } catch {
      // Keep what is shown; the next ask tries again. An older agent without
      // the route owes nothing, and that is what an empty list says.
    }
  }, [connected, signedIn]);

  // Ask when a flight lands, when the session changes, and every 10 s.
  const landed = session?.processing?.last_flight_id ?? null;
  useEffect(() => { void load(); }, [load, landed, session?.state]);
  useEffect(() => {
    const timer = window.setInterval(() => void load(), OWED_POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const current = owed[0] ?? null;
  const show = !flying && (uploaded !== null || current !== null);
  const notice = finished && !flying && (
    <PhotosRead batch={finished} onDismiss={() => setFinished(null)}
                onView={onViewResults ? () => { setFinished(null); onViewResults(finished); } : undefined} />
  );
  if (!show) return notice || null;
  return (
    <>
      {uploaded
        ? <Received batch={uploaded} onDone={close}
                    onViewResults={onViewResults ? (live) => { close(live); onViewResults(live); } : undefined} />
        : current && (
          <Required
            key={current.flight_id} flight={current} waiting={owed.length}
            onUploaded={(b) => { setUploaded(b); void load(); }}
            onDeclined={(rest) => setOwed(rest)}
          />
        )}
      {notice}
    </>
  );
}

/** The frame: covers the app, holds focus, and cannot be dismissed. */
function Frame({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    opener.current = document.activeElement;
    // The primary action has focus as the dialog opens (the shared Button
    // takes no data attribute, so it is found inside its wrapper).
    box.current?.querySelector<HTMLElement>("[data-autofocus-wrap] button")?.focus();
    return () => { if (opener.current instanceof HTMLElement) opener.current.focus(); };
  }, []);

  // Tab stays inside; Escape does nothing — there is no "Later". No key
  // pressed here reaches the flight keys behind it (App.tsx listens on the
  // window): the drone is on the ground while this is open, and must stay
  // there. Releases still pass, so a held key can never stick.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      return;
    }
    if (event.key !== "Tab" || !box.current) return;
    const focusable = Array.from(box.current.querySelectorAll<HTMLElement>(
      "button:not([disabled]), textarea, [href], [tabindex]:not([tabindex='-1'])"));
    if (focusable.length === 0) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4"
      style={{ background: "color-mix(in srgb, var(--background) 88%, transparent)" }}
    >
      <div
        ref={box} role="dialog" aria-modal="true" aria-labelledby={labelledBy} onKeyDown={onKeyDown}
        className="grid w-full max-w-3xl gap-4 rounded-xl border border-[var(--status-warning)] bg-[var(--surface)] p-5 shadow-2xl"
      >
        {children}
      </div>
    </div>
  );
}

/** Exported for the layout harness, which opens it on the decline step. */
export function Required({ flight, waiting, onUploaded, onDeclined, startDeclining = false }: {
  flight: GaugeOwed;
  startDeclining?: boolean;
  waiting: number;
  onUploaded: (batch: GaugeBatch) => void;
  onDeclined: (stillOwed: GaugeOwed[]) => void;
}) {
  const titleId = useId();
  const reasonId = useId();
  const upload = useGaugeUpload({
    flightId: flight.flight_id, sessionId: flight.session_id, label: flight.label, onReleased: onUploaded,
  });
  const [declining, setDeclining] = useState(startDeclining);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);

  const decline = async () => {
    setSending(true);
    setDeclineError(null);
    try {
      onDeclined((await api.declineGaugePhotos(flight.flight_id, reason)).owed);
    } catch (e) {
      setDeclineError(errorText(e, "That could not be recorded. Try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <Frame labelledBy={titleId}>
      <p className="text-sm font-semibold">
        <StatusDot tone="warning">Required</StatusDot>
      </p>
      <h2 id={titleId} className="text-2xl font-bold text-[var(--heading)]">
        Add inspection photos
      </h2>
      <p className="text-sm">
        <strong>{flight.label}</strong> · landed {formatTime(flight.landed_at)}{waiting > 1 && <> · {waiting} flights waiting</>}
      </p>

      {!declining ? (
        <>
          <GaugeSteps />
          <div className="flex flex-wrap items-center gap-3">
            <span className="contents" data-autofocus-wrap>{upload.button("Upload photos")}</span>
          </div>
          {upload.status}
          <div className="border-t border-[var(--border)] pt-3">
            <button
              type="button" disabled={upload.saving}
              onClick={() => setDeclining(true)}
              className="min-h-11 text-sm underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              No photos for this flight…
            </button>
          </div>
          {/* The keys are blocked silently (onKeyDown, above); an operator
              pressing W with nothing happening is told why (v3 page 7). */}
          <p className="text-xs text-[var(--muted)]">Flight keys are paused while this is open.</p>
        </>
      ) : (
        <div className="grid gap-3">
          <Message
            tone="warning"
            text="Inspection photos are required for every inspection flight. Recording that there are none is saved on the audit trail against your name, with your reason."
          />
          <label htmlFor={reasonId} className="text-sm font-semibold">Why are there no photos for this flight?</label>
          <textarea
            id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500}
            autoFocus
            className="w-full min-w-0 border border-[var(--border)] bg-[var(--surface)] p-2 text-sm"
            placeholder="For example: the equipment room was locked, so nothing was inspected."
          />
          {declineError && <Message tone="critical" text={declineError} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => { setDeclining(false); setDeclineError(null); }}>
              Back to uploading photos
            </Button>
            <Button
              onClick={() => void decline()}
              disabled={sending || reason.trim().length < 5}
              title={reason.trim().length < 5 ? "Say why first." : undefined}
            >
              {sending ? "Recording…" : "Record: no photos for this flight"}
            </Button>
          </div>
        </div>
      )}
    </Frame>
  );
}

/** Exported for the layout harness. */
export function Received({ batch, onDone, onViewResults }: {
  batch: GaugeBatch;
  /** Given the batch as it is now, so one still being read can be watched. */
  onDone: (live: GaugeBatch) => void;
  onViewResults?: (live: GaugeBatch) => void;
}) {
  const titleId = useId();
  const live = useBatch(batch);
  return (
    <Frame labelledBy={titleId}>
      <p className="text-sm font-semibold">
        <StatusDot tone="good">Photos received</StatusDot>
      </p>
      <h2 id={titleId} className="text-2xl font-bold text-[var(--heading)]">Reading the photos</h2>
      <p className="text-sm">
        Saved on this laptop. You can close this: reading carries on, and DroneDeck tells you when
        it is done. The results are on this flight's page under Flights.
      </p>
      <div className="max-h-[55vh] overflow-y-auto">{live && <BatchView batch={live} compact />}</div>
      <div className="flex flex-wrap gap-2">
        {onViewResults && <Button variant="primary" onClick={() => onViewResults(live ?? batch)}>Open the mission report</Button>}
        <span data-autofocus-wrap className="contents">
          <Button variant={onViewResults ? "secondary" : "primary"} onClick={() => onDone(live ?? batch)}>Done</Button>
        </span>
      </div>
    </Frame>
  );
}

/** "7 photos · 2 warnings · 1 danger · 1 could not be read" — from the batch's own photos. */
function readSummary(b: GaugeBatch): string {
  let danger = 0, warning = 0;
  for (const p of b.photos) {
    if (p.state === "danger" || p.system_state === "danger") danger += 1;
    else if (p.state === "warning" || p.system_state === "warning") warning += 1;
  }
  const parts = [`${b.image_count} photo${b.image_count === 1 ? "" : "s"}`];
  if (warning) parts.push(`${warning} warning${warning === 1 ? "" : "s"}`);
  if (danger) parts.push(`${danger} danger`);
  if (b.failed_count) parts.push(`${b.failed_count} could not be read`);
  return parts.join(" · ");
}

/** The batch's worst result: red for any danger reading, amber for a warning
 *  or a photo that could not be read, green only when all is well (v3 page 9 —
 *  it was green over "1 danger" when no photo had failed). */
export function worstTone(b: GaugeBatch): "critical" | "warning" | "good" {
  if (b.photos.some((p) => p.state === "danger" || p.system_state === "danger")) return "critical";
  if (b.failed_count || b.photos.some((p) => p.state === "warning" || p.system_state === "warning")) return "warning";
  return "good";
}

/** The corner notice when a watched batch has been read — on whatever page is showing.
 *  Exported for the layout harness. */
export function PhotosRead({ batch, onView, onDismiss }: { batch: GaugeBatch; onView?: () => void; onDismiss: () => void }) {
  return (
    <div role="status" aria-live="polite"
         className="fixed bottom-5 right-5 z-[55] grid w-[min(24rem,calc(100vw-2.5rem))] gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl">
      <p className="text-sm font-semibold">
        <StatusDot tone={worstTone(batch)}>Photos read{batch.name ? ` · ${batch.name}` : ""}</StatusDot>
      </p>
      <p className="pl-5 text-xs text-[var(--muted)]">{readSummary(batch)}</p>
      <div className="flex flex-wrap gap-2 pl-5 pt-1">
        {onView && <Button variant="primary" onClick={onView}>Open the mission report</Button>}
        <Button onClick={onDismiss}>Dismiss</Button>
      </div>
    </div>
  );
}
