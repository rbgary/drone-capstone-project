// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Simplified to the top section and the team line: the numbers, part cards, roadmap and plan document were removed; the main button now opens Set Up; the link-preview description no longer mentions images (no camera since November).
// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The footer's "Meet the team" link was removed with the Team page; the "Built by" line stays.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The Apps and Gallery pages were removed.

import { PROSE_COLUMN, SITE_CONTAINER } from "@/lib/layout";
import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/site/Wordmark";
import { getPageContent } from "@/lib/queries";
import { OPERATOR_HOME, SETUP } from "@/lib/routes";
import { text } from "@/lib/site-content";

export const metadata = {
  title: "DroneDeck — autonomous indoor drone inspection",
  description:
    "An autonomous indoor inspection drone built on a Crazyflie 2.1: it flies a route of " +
    "inspection points, records temperature and pressure at each, reads photos of the " +
    "equipment's gauges taken after landing, and flags what looks wrong on a dashboard.",
};

/**
 * The landing page: the name, what it is, the photo, and the team line. Its words
 * and photo are edited at /admin/pages/home.
 *
 * Simplified 2026-12-09 for the final product: the numbers, the six part cards,
 * the sprint roadmap and the planning-document section were removed (they were
 * class planning, not the product, and out of date). With more time to test:
 * remove their now-unused fields from PAGE_SPECS.home in lib/site-content.ts,
 * and delete components/site/PartCards.tsx and the /projects pages
 * (app/(public)/projects/, now redirected home in next.config.ts).
 */
export default async function LandingPage() {
  const home = await getPageContent("home");
  const hero = text(home, "heroImage");

  return (
    <main className={`${SITE_CONTAINER} py-16 md:py-20`}>
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <div className={PROSE_COLUMN}>
          <p className="eyebrow text-[var(--heading)]">{text(home, "eyebrow")}</p>
          <h1 className="mt-4">
            <Wordmark size="lg" />
          </h1>
          <p className="font-display mt-5 text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
            {text(home, "title")}
          </p>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[var(--muted)]">{text(home, "intro")}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            {/* A fixed label: the saved "primaryCta" text described the old Projects link. */}
            <Link href={SETUP}
                  className="inline-flex min-h-11 items-center rounded-lg bg-[var(--primary)] px-5 font-medium text-[var(--on-primary)]">
              Set up the system
            </Link>
            <Link href={OPERATOR_HOME}
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-5 font-medium">
              {text(home, "secondaryCta")}
            </Link>
          </div>
        </div>

        {hero && (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-sm">
            {/* A white well in both themes: the photograph's own background is white. */}
            <Image
              src={hero}
              alt={text(home, "heroImageAlt")}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-contain p-4"
            />
          </div>
        )}
      </section>

      <section className="mt-16 border-t border-[var(--border)] pt-8">
        <p className="text-sm text-[var(--muted)]">
          {text(home, "teamLine")}
        </p>
      </section>
    </main>
  );
}
