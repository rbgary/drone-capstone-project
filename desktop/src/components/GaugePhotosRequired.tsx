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
 *   • NO OS notification (owner, 2026-11-29): the dialog alone enforces it —
 *     the operator must come back to the window to do anything else — and the
 *     app should behave the same on every machine, without a permission ask.
 *
 * After the upload it stays open to show the photos being read (a bar, n of
 * N) and each photo's result, until Done. The same results stay on Control
 * (GaugePhotos.tsx, the panel).
 */

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { api, type GaugeBatch, type GaugeOwed, type Session } from "@/lib/agent";
import { formatTime } from "@/lib/format";
import { BatchView, GaugeSteps, errorText, useBatch, useGaugeUpload } from "@/pages/control/GaugePhotos";
import { Button, Message, StatusDot } from "@/components/ui";

/** How often the agent is asked, besides every landing and session change. */
const OWED_POLL_MS = 10_000;

export function GaugePhotosRequired({ session, connected, flying }: {
  session: Session | null;
  connected: boolean;
  flying: boolean;
}) {
  const signedIn = session !== null && session.state !== "signed_out";
  const [owed, setOwed] = useState<GaugeOwed[]>([]);
  const [uploaded, setUploaded] = useState<GaugeBatch | null>(null);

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
  if (!show) return null;
  return uploaded
    ? <Received batch={uploaded} onDone={() => { setUploaded(null); void load(); }} />
    : current && (
      <Required
        key={current.flight_id} flight={current} waiting={owed.length}
        onUploaded={(b) => { setUploaded(b); void load(); }}
        onDeclined={(rest) => setOwed(rest)}
      />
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
        className="grid w-full max-w-3xl gap-4 border-2 border-[var(--status-warning)] bg-[var(--surface)] p-5 shadow-2xl"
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
      <p className="text-sm font-bold uppercase tracking-[0.06em]">
        <StatusDot tone="warning">Required · operator step</StatusDot>
      </p>
      <h2 id={titleId} className="text-2xl font-bold text-[var(--heading)]">
        Photograph the equipment you just inspected
      </h2>
      <p className="text-sm">
        <strong>{flight.label}</strong> landed at {formatTime(flight.landed_at)}. Every inspection
        flight needs photos of what was inspected on its route — gauges, indicator lights, or any
        other part of the machine. Gauges are read for their pressure and system status; every
        photo is kept with the flight's record. {waiting > 1 && <strong>{waiting} flights are waiting for photos; this is the oldest.</strong>}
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
export function Received({ batch, onDone }: { batch: GaugeBatch; onDone: () => void }) {
  const titleId = useId();
  const live = useBatch(batch);
  return (
    <Frame labelledBy={titleId}>
      <p className="text-sm font-bold uppercase tracking-[0.06em]">
        <StatusDot tone="good">Photos received</StatusDot>
      </p>
      <h2 id={titleId} className="text-2xl font-bold text-[var(--heading)]">Reading the photos</h2>
      <p className="text-sm">
        They are saved on this laptop and are being read now. You can close this while they are
        read: the results also stay on the Control page.
      </p>
      <div className="max-h-[55vh] overflow-y-auto">{live && <BatchView batch={live} />}</div>
      <div><span data-autofocus-wrap className="contents"><Button variant="primary" onClick={onDone}>Done</Button></span></div>
    </Frame>
  );
}
