// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Comments only: a departed team member's name was removed
// from design-rationale notes (dates and reasons kept); no code change.
// This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3: shorter text — intros and notes that repeated
// a label or button removed, explanations cut to a line.

/**
 * PLAYBACK — Flights › All flights (FlightsPage.tsx). It was its own page in the
 * sidebar until redesign v3 (2026-10-11, design review: "click there, see all the
 * flights, select one and play it back").
 *
 * The list is every flight that can be played back — this laptop's and
 * everyone's in Supabase, each once (AllFlights, GET /history/flights);
 * choosing one opens the player (FlightPlaybackView) on this page, and Back
 * returns to the list. A session's own flights also open the same player from
 * their Replay tab (FlightPage.tsx) — one player, two ways in.
 */

import { useState } from "react";
import type { FlightListItem, Mode } from "@/lib/agent";
import { AllFlights, flightTitle } from "@/pages/sessions/AllFlights";
import { FlightPlaybackView } from "@/pages/sessions/Playback";

export function PlaybackPage({ refreshKey, mode }: { refreshKey: unknown; mode: Mode }) {
  const [playing, setPlaying] = useState<FlightListItem | null>(null);

  if (playing) {
    return <FlightPlaybackView flightId={playing.id} title={flightTitle(playing)}
                               backLabel="← All flights" onBack={() => setPlaying(null)} />;
  }

  return (
    <div className="grid gap-4">
      <AllFlights refreshKey={refreshKey} mode={mode} onPlay={setPlaying} />
    </div>
  );
}
