// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Missions are planned and flown in the desktop app; the
// web's zone planner queued missions nothing flies, so its pages now go to the dashboard.

import { redirect } from "next/navigation";
import { OPERATOR_HOME } from "@/lib/routes";

/**
 * Removed 2026-12-05 (Yordi): a mission queued here was never flown, even with
 * the radio connected — the desktop app plans and flies missions (rooms and
 * inspection points, docs/features/missions/floor-plans.md). The old page is in
 * git history; its components (mission-planner.tsx, mission-queue.tsx) are kept
 * unused for when plans sync to Supabase. An old link lands on the dashboard.
 */
export default function Removed(): never {
  redirect(OPERATOR_HOME);
}
