// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The intro now explains that the dashboard needs a signed-in account, and a link returns to the public site.
// With more time to test: a public /dashboard page explaining sign-in could replace the bare redirect to /login
// (lib/supabase/middleware.ts sends signed-out visitors here; signOut in lib/mutations.ts already goes to HOME).
import Link from "next/link";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { Wordmark } from "@/components/site/Wordmark";
import { LoginForm } from "@/components/ui/login-form";
import { HOME } from "@/lib/routes";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <div className="mb-10 flex items-center justify-between gap-3">
        <Link href={HOME} aria-label="DroneDeck — home" className="flex min-h-11 items-center">
          <Wordmark size="md" />
        </Link>
        <ThemeToggle />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        The dashboard shows past missions, flights and their results. It is for signed-in
        DroneDeck accounts — the same account the desktop app uses.
      </p>
      <LoginForm next={next} />
      {/* A way back for anyone who signed out or opened the Dashboard by mistake. */}
      <Link href={HOME} className="mt-6 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">
        ← Back to the DroneDeck site
      </Link>
    </main>
  );
}
