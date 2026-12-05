// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). °C | °F for the web dashboard: sets the reader's cookie
// and redraws the page in that unit.

"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { saveTempUnit, type TempUnit } from "@/lib/temperature";

/**
 * The reader's temperature unit (lib/temperature.ts). The pages draw their
 * numbers on the server, so a change sets the cookie and asks the server for
 * the page again (router.refresh) — every temperature on it, not only the
 * chart beside the toggle, follows.
 */
export function TempUnitToggle({ unit, label = "Temperature unit" }: { unit: TempUnit; label?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const choose = (next: TempUnit) => {
    if (next === unit) return;
    saveTempUnit(next);
    startTransition(() => router.refresh());
  };
  return (
    <div role="group" aria-label={label} aria-busy={pending}
         className="inline-flex shrink-0 gap-0.5 rounded-lg bg-[var(--surface-2)] p-0.5">
      {(["C", "F"] as const).map((u) => (
        <button
          key={u}
          type="button"
          aria-pressed={unit === u}
          onClick={() => choose(u)}
          className={`min-h-8 rounded-md px-2.5 text-xs font-semibold ${
            unit === u
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          °{u}
        </button>
      ))}
    </div>
  );
}
