// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Laid out like the desktop app's window: the sidebar, the top strip, and the page in a 20 px gutter.

import { getCurrentProfile, getNotifications, getUnreadCount } from "@/lib/queries";
import { NotificationsProvider } from "./notifications";
import { OperatorMobileNav } from "./OperatorMobileNav";
import { OperatorSidebar } from "./OperatorSidebar";
import { OperatorTopStrip } from "./OperatorTopStrip";

/**
 * The frame every operator page sits in — /app and /admin alike, so the two
 * look like one place. A fixed left sidebar on wide screens (the layout of
 * ../doctor-portfolio's admin studio), a slim sticky bar on phones.
 */
export async function OperatorShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const profile = await getCurrentProfile();
  const account = profile ? { email: profile.email, name: profile.full_name, role: profile.role } : null;
  const isOperator = profile?.role === "operator";
  // Notifications are an operator's (migration 20261009000017): the latest for
  // the bell, and the unread count. A database without the table reads none.
  const [notes, unread] = profile && isOperator
    ? await Promise.all([getNotifications(20), getUnreadCount()])
    : [{ rows: [], migrated: true }, 0];

  const shell = (
    <div className="min-h-screen bg-[var(--background)]">
      {/* z-40: the notifications panel opens out of the sidebar over the page;
          the page's own stacking contexts (overflow tables) must not cover it. */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-[var(--border)] bg-[var(--surface)] lg:block">
        <OperatorSidebar account={account} isOperator={isOperator} />
      </div>
      <div className="lg:pl-60">
        <OperatorMobileNav account={account} isOperator={isOperator} />
        {/* The desktop app's top strip (components/FlightStrip.tsx). */}
        <div className="hidden lg:block"><OperatorTopStrip isOperator={isOperator} /></div>
        {/* The desktop's page area: a 16/20 px gutter, the page's parts 20 px apart. */}
        <main id="main" className={`w-full px-4 py-5 ${wide ? "max-w-[96rem]" : "max-w-[80rem]"}`}>
          {children}
        </main>
      </div>
    </div>
  );
  return profile && isOperator ? (
    <NotificationsProvider userId={profile.id} initial={notes.rows} unread={unread}>
      {shell}
    </NotificationsProvider>
  ) : shell;
}
