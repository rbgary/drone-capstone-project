// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The tab's switch (SectionSwitch) under the title, as on the desktop app.

import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { SectionSwitch } from "@/components/operator/SectionSwitch";
import { ManualControl } from "@/components/manual-control";
import { SETUP, MANUAL } from "@/lib/routes";

export const metadata = { title: "Manual control" };

export default function ManualPage() {
  return (
    <div className="space-y-5">
      <PageHeader nav={<SectionSwitch section="fly" current={MANUAL} />}
        title="Manual control"
        description={
          <>
            Fly the drone by keyboard. This only works on the computer the radio is plugged
            into, with DroneDeck running —{" "}
            <Link href={SETUP} className="underline underline-offset-4">
              set it up
            </Link>{" "}
            first. The desktop app has the same controls and works in every browser setup.
          </>
        }
      />
      <ManualControl />
    </div>
  );
}
