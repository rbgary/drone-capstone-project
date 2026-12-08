// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). The reader's temperature unit, read on the server.

import "server-only";
import { cookies } from "next/headers";
import { parseTempUnit, TEMP_UNIT_COOKIE, type TempUnit } from "@/lib/temperature";

/** The unit this reader chose (lib/temperature.ts); °C when they have not. */
export async function getTempUnit(): Promise<TempUnit> {
  const store = await cookies();
  return parseTempUnit(store.get(TEMP_UNIT_COOKIE)?.value);
}
