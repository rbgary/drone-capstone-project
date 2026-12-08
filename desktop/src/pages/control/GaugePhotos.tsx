// This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A Lights chip (green OK, red Danger, grey Can't tell) on each photo; a lights photo
// leaves out the gauges it does not show; "No gauge read" became "Nothing read".

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 8: failures read without the Python class
// name (kept in the agent's log, not on hover); an unreadable dial's reason shows under its pills; pills wrap;
// the batch's cloud messages are fixed sentences, never the cloud error's text; nothing blank.

// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: compact photo rows (BatchView compact); shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

// This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The upload, the steps and the batch view are shared
// with the required-photos dialog; the panel lists the recent batches; the steps fit any computer;
// photos of any part of the machine, not only gauges.

// This file was created on 11/24/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). After a flight lands, Control asks the operator to
// photograph the gauges, uploads the photos, shows them being read, then each result.

/**
 * Gauge photos: the pieces the REQUIRED-PHOTOS DIALOG (GaugePhotosRequired.tsx)
 * and the Control page's panel share.
 *
 * THE ASK lives in the dialog: every mission and Manual flight that lands owes
 * its gauge photos (gauge_uploads.py) and the dialog will not go away until
 * they are uploaded or declined with a reason. The drone has no camera
 * (CLAUDE.md, "Out of scope"), so the operator photographs each gauge on
 * their phone and uploads the photos here.
 *
 * THE UPLOAD goes to the agent, one photo at a time, and is SAVED ON THIS
 * LAPTOP before anything else. The agent sends the batch to Supabase and the
 * gauge worker reads it (docs/features/pipeline/gauge.txt); a batch is polled
 * every 2 s until every photo is read.
 *
 * THE STATES, each in words: saving to this laptop (photo n of N) → waiting
 * to be sent (with why, when Supabase cannot be reached — it retries on its
 * own) → waiting for the reader → reading (a bar: n of N read) → done, each
 * photo with both its gauges' readings and bands, as the pipeline gave them.
 * A band is never colour alone: it is written, with a shape.
 *
 * THE PANEL on Control (Auto under the mission's result, Manual in its
 * column) lists the most recent batches, so their results stay on screen
 * after the dialog closes, and offers to add more photos to the last flight.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  api, AgentError, type GaugeBatch, type GaugePhoto, type GaugeState, type LightsState, type Session,
} from "@/lib/agent";
import { formatTime } from "@/lib/format";
import { Button, Message, Panel, Spinner, StatusDot, TONE_COLOR, TONE_ICON, type Tone } from "@/components/ui";

const POLL_MS = 2000;
const ACCEPT = ".heic,.heif,.jpg,.jpeg,.png,image/heic,image/heif,image/jpeg,image/png";
/** Batches the panel keeps on screen. */
const RECENT = 3;

const BAND: Record<GaugeState, { tone: Tone; text: string }> = {
  ok: { tone: "good", text: "OK" },
  warning: { tone: "warning", text: "Warning" },
  danger: { tone: "critical", text: "Danger" },
  unreadable: { tone: "idle", text: "Unreadable" },
};

/** The lights glow green (ok) or red (danger); one of each cannot be told. */
const LIGHTS_BAND: Record<LightsState, { tone: Tone; text: string }> = {
  ok: { tone: "good", text: "OK" },
  danger: { tone: "critical", text: "Danger" },
  unknown: { tone: "idle", text: "Can't tell" },
};
const LIGHTS_RETAKE = "Retake it closer, facing the lights.";

/** Not finished: keep asking the agent — through a lost connection or a
 *  sign-out too, so the readings appear once either comes back. */
export function inProgress(b: GaugeBatch): boolean {
  return b.state !== "sent" || b.status !== "done";
}

export function errorText(e: unknown, fallback: string): string {
  return e instanceof AgentError ? e.message : fallback;
}

/** The three steps, numbered in the order they happen. Worded for any
 *  computer and any phone (owner, 2026-11-29): no AirDrop, which is Mac-only. */
export function GaugeSteps() {
  return (
    <ol className="grid gap-2 text-sm">
      <li><strong>1.</strong> Photograph each thing you inspected. Hold the phone square to gauges.</li>
      <li><strong>2.</strong> Move the photos to this computer.</li>
      <li><strong>3.</strong> Press <strong>Upload photos</strong> (HEIC, JPG or PNG, up to 25 MB).</li>
    </ol>
  );
}

type Saving = { done: number; total: number };

/**
 * Upload photos for one flight: start a batch, save each photo on this laptop
 * (one request each, so the count is honest), then release it. A file the
 * agent refuses is reported and skipped; the rest still go.
 */
export function useGaugeUpload({ flightId, sessionId, label, onReleased }: {
  flightId: string | null;
  sessionId: string | null;
  /** What the photos follow, for the batch's name. */
  label: string;
  onReleased: (batch: GaugeBatch) => void;
}) {
  const [saving, setSaving] = useState<Saving | null>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    setError(null);
    setRefused([]);
    setSaving({ done: 0, total: files.length });
    try {
      const batch = await api.createGaugeBatch({
        name: `${label} · ${formatTime(new Date().toISOString())}`,
        session_id: sessionId, flight_id: flightId,
      });
      const notSaved: string[] = [];
      for (const [i, file] of files.entries()) {
        try {
          await api.addGaugePhoto(batch.id, file);
        } catch (e) {
          notSaved.push(errorText(e, `${file.name} could not be saved.`));
        }
        setSaving({ done: i + 1, total: files.length });
      }
      setRefused(notSaved);
      if (notSaved.length < files.length) onReleased(await api.releaseGaugeBatch(batch.id));
      else setError("None of these files could be added. Pick HEIC, JPG or PNG photos.");
    } catch (e) {
      setError(errorText(e, "The photos could not be uploaded."));
    } finally {
      setSaving(null);
      if (input.current) input.current.value = "";
    }
  };

  /** The button and the hidden file input behind it. */
  const button = (text: string, variant: "primary" | "secondary" = "primary") => (
    <>
      <input
        ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void upload(Array.from(e.target.files ?? []))}
      />
      <Button
        variant={variant} disabled={saving !== null}
        title={saving ? "Wait for these photos to be saved first." : undefined}
        onClick={() => input.current?.click()}
      >
        {text}
      </Button>
    </>
  );

  const status = (
    <>
      {saving && (
        <Spinner label={`Saving photo ${Math.min(saving.done + 1, saving.total)} of ${saving.total} to this laptop…`} />
      )}
      {error && <Message tone="critical" text={error} />}
      {refused.length > 0 && (
        <div className="grid gap-1" role="status">
          <p className="text-sm">{refused.length === 1 ? "One file was not added:" : `${refused.length} files were not added:`}</p>
          <ul className="grid gap-1">
            {refused.map((r, i) => <li key={i} className="text-xs"><StatusDot tone="warning">{r}</StatusDot></li>)}
          </ul>
        </div>
      )}
    </>
  );

  return { saving: saving !== null, button, status };
}

/** One batch, asked for again every 2 s until every photo is read. */
export function useBatch(initial: GaugeBatch | null): GaugeBatch | null {
  const [batch, setBatch] = useState<GaugeBatch | null>(initial);
  useEffect(() => { setBatch(initial); }, [initial]);
  const id = batch?.id ?? null;
  const moving = batch ? inProgress(batch) : false;
  useEffect(() => {
    if (!id || !moving) return;
    const timer = window.setInterval(() => {
      api.gaugeBatch(id).then(setBatch).catch(() => { /* the next tick tries again */ });
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [id, moving]);
  return batch;
}

/**
 * The Control page's panel: the most recent batches and their results, and
 * more photos for the last flight. The REQUIRED ask is the dialog's.
 */
export function GaugePhotosPanel({ session, label }: {
  session: Session;
  /** What more photos follow, for the batch's name: the mission, or "Manual flight". */
  label: string;
}) {
  const flightId = session.processing?.last_flight_id ?? null;
  const [batches, setBatches] = useState<GaugeBatch[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const found = await api.gaugeBatches();
      setBatches(found.batches.slice(0, RECENT));
      setLoadError(null);
    } catch (e) {
      setLoadError(errorText(e, "The inspection photos could not be read."));
    }
  }, []);

  // Again when a flight lands (the dialog may just have uploaded its photos).
  useEffect(() => { void load(); }, [load, flightId]);
  const moving = batches?.some(inProgress) ?? false;
  useEffect(() => {
    const timer = window.setInterval(() => void load(), moving ? POLL_MS : 10_000);
    return () => window.clearInterval(timer);
  }, [moving, load]);

  const more = useGaugeUpload({
    flightId, sessionId: session.session_id, label,
    onReleased: (b) => setBatches((now) => [b, ...(now ?? []).filter((x) => x.id !== b.id)].slice(0, RECENT)),
  });

  if (batches !== null && batches.length === 0 && !flightId && !loadError) return null;

  return (
    <Panel
      title="Inspection photos"
      bodyClassName="grid gap-4 px-4 py-3"
    >
      {flightId && (
        <div className="flex flex-wrap items-center gap-3">
          {more.button("Upload more photos", "secondary")}
        </div>
      )}
      {more.status}
      {loadError && (
        <div className="grid gap-2">
          <Message tone="critical" text={loadError} />
          <div><Button onClick={() => void load()}>Try again</Button></div>
        </div>
      )}
      {batches === null && !loadError && <Spinner label="Looking for inspection photos…" />}
      {batches?.length === 0 && <p className="text-sm">No inspection photos yet.</p>}
      {batches?.map((b) => <BatchView key={b.id} batch={b} />)}
    </Panel>
  );
}

export function BatchView({ batch, compact = false }: {
  batch: GaugeBatch;
  /** One row per photo — a thumbnail, its name, its readings (redesign v3: the
   *  flight page and the reading window). The full cards stay on Fly. */
  compact?: boolean;
}) {
  return (
    <section aria-label={batch.name ?? "Inspection photos"} className="grid gap-3 border-t border-[var(--border)] pt-3">
      <p className="text-sm font-semibold">{batch.name ?? "Inspection photos"}</p>
      <BatchProgress batch={batch} />
      {compact ? (
        <ul className="grid divide-y divide-[var(--border)]">
          {batch.photos.map((p) => <PhotoCard key={p.id} batchId={batch.id} photo={p} compact />)}
        </ul>
      ) : (
        <div className="@container">
          <ul className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
            {batch.photos.map((p) => <PhotoCard key={p.id} batchId={batch.id} photo={p} />)}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Where the batch stands, in words — and once it is being read, a bar. */
function BatchProgress({ batch }: { batch: GaugeBatch }) {
  const total = batch.image_count;
  if (batch.state !== "sent") {
    return batch.last_error ? (
      // last_error is the agent's plain reason (cloud.operator_words) — never a
      // cloud error's own text.
      <Message tone="warning" text={`Saved on this laptop, not sent yet: ${batch.last_error.trim() || "Supabase could not be reached"}. It will keep trying on its own.`} />
    ) : (
      <Spinner label={`Saved on this laptop. Sending ${total} photo${total === 1 ? "" : "s"} to be read…`} />
    );
  }
  if (batch.cloud === "signed_out") return <Message tone="warning" text="Sign in to see these photos' readings." />;
  if (batch.cloud === "error") {
    return <Message tone="warning" text={`The readings could not be fetched: ${batch.cloud_error?.trim() || "Supabase could not be reached"}. Trying again…`} />;
  }
  const read = batch.done_count;
  const failed = batch.failed_count;
  const words = batch.status === "done"
    ? `All ${total} photo${total === 1 ? "" : "s"} read${failed ? ` · ${failed} could not be` : ""}.`
    : read === 0 && batch.status === "queued"
      ? "Waiting for the photo reader to start…"
      : `Reading photos: ${read} of ${total} read${failed ? ` · ${failed} could not be` : ""}.`;
  const percent = total > 0 ? Math.round((read / total) * 100) : 0;
  return (
    <div className="grid gap-1.5">
      <div
        role="progressbar" aria-label="Photos read"
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={read}
        aria-valuetext={`${read} of ${total} photos read`}
        className="h-3 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-2)]"
      >
        <div className="h-full bg-[var(--primary)] motion-safe:transition-[width] motion-safe:duration-500"
             style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm" aria-live="polite">{words}</p>
    </div>
  );
}

/** StatusDot, with its shape beside the FIRST line: a reading's reason wraps,
 *  and StatusDot centres the shape on the whole block. */
function Band({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-sm">
      <span aria-hidden="true" className="leading-5" style={{ color: TONE_COLOR[tone] }}>{TONE_ICON[tone]}</span>
      <span className="min-w-0 leading-5">{children}</span>
    </p>
  );
}

/**
 * The agent's failure words without the Python class it appends
 * ("not an image (UnidentifiedImageError)" → "not an image"): the operator
 * reads the words. The full text is kept where it is useful — the agent's log
 * and the photo store — and is NOT offered on hover: an operator cannot act on
 * a class name, and a tooltip is out of reach of the keyboard, screen readers
 * and touch (redesign v3 page 8). Every failure the agent writes starts with
 * words (gauge_worker.py, photo.py, cli.py — plain since page 8), and a blank
 * result falls back to the caller's own words, so nothing technical or empty shows.
 */
export function plainError(text: string): string {
  // Blank in, blank out: every caller has words to fall back on.
  return text.replace(/\s*\((?:[A-Z][A-Za-z0-9_]*\.)*[A-Z][A-Za-z0-9_]*(?:Error|Exception)\)\s*$/, "").trim();
}

function Reading({ name, value, state, error, chip = false }: {
  name: string; value: string | null; state: GaugeState | null; error: string | null;
  /** A small chip, for the compact photo rows (redesign v3). */
  chip?: boolean;
}) {
  if (!state) return null;
  const band = BAND[state];
  if (chip) {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium"
            style={{ borderColor: TONE_COLOR[band.tone], color: "var(--foreground)" }}>
        <span aria-hidden="true" style={{ color: TONE_COLOR[band.tone] }}>{TONE_ICON[band.tone]}</span>
        {/* Wraps, never clipped: the pill is the reading. */}
        <span className="min-w-0 wrap-anywhere">{name} {state === "unreadable" ? "unreadable" : `${value} · ${band.text}`}</span>
      </span>
    );
  }
  return (
    <Band tone={band.tone}>
      <span className="font-semibold">{name}:</span>{" "}
      {state === "unreadable" ? `Unreadable${plainError(error ?? "") ? ` — ${plainError(error ?? "")}` : ""}` : `${value} · ${band.text}`}
    </Band>
  );
}

function LightsReading({ state, chip = false }: { state: LightsState; chip?: boolean }) {
  const band = LIGHTS_BAND[state];
  if (chip) {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium"
            style={{ borderColor: TONE_COLOR[band.tone], color: "var(--foreground)" }}>
        <span aria-hidden="true" style={{ color: TONE_COLOR[band.tone] }}>{TONE_ICON[band.tone]}</span>
        <span className="min-w-0 wrap-anywhere">Lights · {band.text}</span>
      </span>
    );
  }
  return (
    <Band tone={band.tone}>
      <span className="font-semibold">Lights:</span> {band.text}{state === "unknown" ? `. ${LIGHTS_RETAKE}` : ""}
    </Band>
  );
}

function PhotoCard({ batchId, photo, compact = false }: { batchId: string; photo: GaugePhoto; compact?: boolean }) {
  const pressure = photo.kpa === null ? null : `${photo.kpa.toFixed(1)} kPa`;
  const system = photo.system_value === null ? null : `${photo.system_value.toFixed(0)} / 100`;
  const waiting = !photo.sent ? "Saved on this laptop"
    : photo.status === "processing" ? "Reading…"
      : photo.status === "pending" || photo.status === null ? "Waiting to be read" : null;
  const lights = photo.lights ?? null;
  // A photo shows what is in it: on a photo of the lights, the gauges it does not show
  // are left out rather than listed as unreadable.
  const showPressure = !(lights && photo.state === "unreadable");
  const showSystem = !(lights && photo.system_state === "unreadable");
  const noGauge = photo.state === "unreadable" && photo.system_state === "unreadable";
  const nothing = noGauge && !lights;
  const lightsWords = lights ? `lights ${LIGHTS_BAND[lights].text}` : null;
  const summary = photo.status === "done"
    ? nothing ? "nothing read; kept with the flight's record"
      : noGauge ? lightsWords ?? ""
        : [`pressure ${pressure ?? "unreadable"}, system status ${system ?? "unreadable"}`, lightsWords]
          .filter(Boolean).join(", ")
    : photo.status === "failed" ? "could not be read" : (waiting ?? "");
  const body = (
    <>
      {photo.status === "failed" && (
        <Band tone="critical">
          <span className="font-semibold">Failed:</span> {plainError(photo.error ?? "") || "the photo could not be read"}
        </Band>
      )}
      {photo.status === "done" && (nothing ? (
        // Another part of the machine: no gauge and no lights found. Not a
        // failure — the photo is kept — but a gauge or lights photo that reads
        // this way needs retaking, so it says so.
        <Band tone="idle">
          <span className="font-semibold">Nothing read</span> (no gauge or lights found).
          Kept with this flight's record. If it shows a gauge or the lights, retake it straight on.
        </Band>
      ) : (
        compact ? (
          <span className="grid gap-1">
            <span className="flex flex-wrap gap-1.5">
              {showPressure && <Reading chip name="Pressure" value={pressure} state={photo.state} error={photo.error} />}
              {showSystem && <Reading chip name="Status" value={system} state={photo.system_state} error={photo.system_error} />}
              {lights && <LightsReading chip state={lights} />}
            </span>
            {/* Why a dial could not be read — the agent's reason, which the
                pill alone dropped (redesign v3 page 8). */}
            {showPressure && photo.state === "unreadable" && plainError(photo.error ?? "") && (
              <span className="text-xs text-[var(--muted)]">Pressure: {plainError(photo.error ?? "")}</span>
            )}
            {showSystem && photo.system_state === "unreadable" && plainError(photo.system_error ?? "") && (
              <span className="text-xs text-[var(--muted)]">Status: {plainError(photo.system_error ?? "")}</span>
            )}
            {lights === "unknown" && <span className="text-xs text-[var(--muted)]">{LIGHTS_RETAKE}</span>}
          </span>
        ) : (
          <>
            {showPressure && <Reading name="Pressure" value={pressure} state={photo.state} error={photo.error} />}
            {showSystem && <Reading name="System status" value={system} state={photo.system_state} error={photo.system_error} />}
            {lights && <LightsReading state={lights} />}
          </>
        )
      ))}
      {waiting && (photo.status === "processing"
        ? <Spinner label={waiting} />
        : <p className="text-sm"><StatusDot tone="idle">{waiting}</StatusDot></p>)}
    </>
  );
  if (compact) {
    return (
      <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 py-2.5">
        <Picture batchId={batchId} photo={photo} alt={`${photo.filename}: ${summary}`} small />
        <div className="grid min-w-0 gap-1">
          <p className="min-w-0 wrap-anywhere text-sm font-medium">{photo.filename}</p>
          {body}
        </div>
      </li>
    );
  }
  return (
    <li className="grid content-start gap-2 rounded-lg border border-[var(--border)] p-3">
      <Picture batchId={batchId} photo={photo} alt={`${photo.filename}: ${summary}`} />
      <p className="mono min-w-0 wrap-anywhere text-xs">{photo.filename}</p>
      {body}
    </li>
  );
}

/** The worker's annotated picture once there is one; a placeholder until then. */
function Picture({ batchId, photo, alt, small = false }: { batchId: string; photo: GaugePhoto; alt: string; small?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!photo.annotated) return;
    let live = true;
    let made: string | null = null;
    setError(null);
    api.gaugePicture(batchId, photo.id)
      .then((u) => { made = u; if (live) setUrl(u); else URL.revokeObjectURL(u); })
      .catch((e: unknown) => { if (live) setError(errorText(e, "The picture could not be loaded.")); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [batchId, photo.id, photo.annotated, attempt]);

  if (url) return <img src={url} alt={alt} className="aspect-[4/3] w-full rounded-md bg-[var(--surface-2)] object-contain" />;
  if (small) {
    // A thumbnail has no room for words: a plain tile, the row says the state.
    return <div aria-hidden="true" className="aspect-[4/3] w-full rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-2)]" />;
  }
  return (
    <div className="grid aspect-[4/3] w-full place-items-center rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-3 text-center text-xs">
      {error ? (
        <span className="grid gap-2">
          <span>{error}</span>
          <span><Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button></span>
        </span>
      ) : photo.annotated ? "Loading the read photo…" : photo.status === "failed" ? "No picture: this photo could not be read." : "The read photo appears here."}
    </div>
  );
}
