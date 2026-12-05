// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). Styled like the desktop app's sidebar (components/Sidebar.tsx): tighter, a grey active row, no coloured edge.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HOME, OPERATOR_HOME } from "@/lib/routes";
import { OPERATOR_GROUPS, activeHref } from "./nav-items";
import { ProfileMenu, type OperatorAccount } from "./ProfileMenu";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { Wordmark } from "@/components/site/Wordmark";

/**
 * The operator view's left sidebar. Copied from ../doctor-portfolio's
 * AdminSidebar: brand at the top, the pages, then "View site" and the account at
 * the foot — adapted into two groups, and the email and Sign out moved into the
 * account menu.
 */
export function OperatorSidebar({ account, isOperator }: { account: OperatorAccount | null; isOperator: boolean }) {
  const pathname = usePathname();
  const groups = OPERATOR_GROUPS.filter((g) => !g.operatorOnly || isOperator);
  const active = activeHref(pathname, groups);

  return (
    <aside className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        {/* Home of this view: the dashboard. */}
        <Link href={OPERATOR_HOME} aria-label="DroneDeck — dashboard home" className="flex min-h-11 items-center">
          <Wordmark />
        </Link>
      </div>

      <nav aria-label="Operator" className="flex-1 space-y-4 overflow-y-auto px-2 pb-3">
        {groups.map((group, g) => (
          <div key={group.label}>
            {/* The desktop's first group has no heading; the website group keeps one. */}
            {g > 0 && <p className="eyebrow px-2 pb-1.5">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.filter((item) => !item.foot).map((item) => {
                const current = item.href === active;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? "page" : undefined}
                      className={`flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                        current
                          ? "bg-[var(--surface-2)] text-[var(--foreground)]"
                          : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
                        <path d={item.icon} fillRule={item.evenOdd ? "evenodd" : undefined}
                              clipRule={item.evenOdd ? "evenodd" : undefined} />
                      </svg>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-[var(--border)] p-2">
        {/* Settings at the foot, where the desktop app keeps it. */}
        {groups.flatMap((g) => g.items).filter((item) => item.foot).map((item) => {
          const current = item.href === active;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                current
                  ? "bg-[var(--surface-2)] text-[var(--foreground)]"
                  : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
                <path d={item.icon} fillRule="evenodd" clipRule="evenodd" />
              </svg>
              {item.label}
            </Link>
          );
        })}
        <div className="flex items-center gap-1">
          <Link
            href={HOME}
            className="flex min-h-10 flex-1 items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7 7-7M3 12h18" />
            </svg>
            View site
          </Link>
          <ThemeToggle />
        </div>
        {account && <ProfileMenu account={account} placement="up" />}
      </div>
    </aside>
  );
}
