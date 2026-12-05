// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). A team member is only a name, a role and a picture.

import Image from "next/image";
import type { TeamMemberRow } from "@/lib/queries";

/**
 * One person: picture, name and role — nothing else (the owner, 2026-12-05:
 * the team kept as small as possible). Profile pages, bios, links and email
 * were removed; their columns stay in the database, unread.
 */
export function TeamCard({ member, compact = false }: { member: TeamMemberRow; compact?: boolean }) {
  const initial = member.full_name.trim().charAt(0).toUpperCase();

  return (
    <article className="flex w-full flex-col items-center text-center">
      <div
        className={`relative overflow-hidden rounded-xl bg-[var(--surface-2)] ring-1 ring-[var(--border)] ${
          compact ? "h-24 w-24" : "aspect-square w-full max-w-56"
        }`}
      >
        {member.avatar_url ? (
          <Image
            src={member.avatar_url}
            alt={`Photo of ${member.full_name}`}
            fill
            sizes={compact ? "96px" : "224px"}
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className={`font-display text-[var(--heading)] ${compact ? "text-3xl" : "text-5xl"}`}>
              {initial}
            </span>
          </div>
        )}
      </div>
      <h3 className={`font-display mt-3 font-semibold ${compact ? "text-base" : "text-lg"}`}>
        {member.full_name}
      </h3>
      {member.role && <p className="text-sm text-[var(--muted)]">{member.role}</p>}
    </article>
  );
}
