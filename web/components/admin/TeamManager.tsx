// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). A team member is only a name, a role and a picture.

"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createMember, deleteMember, reorderMembers, updateMember } from "@/lib/mutations";
import { attempt } from "@/lib/save";
import type { TeamMemberRow } from "@/lib/queries";
import { EMPTY_MEMBER, hobbies, links, photos, type MemberInput } from "@/lib/team-profile";
import { DraftNotice, EditorBar, type EditorState } from "./EditorBar";
import { ImagePicker } from "./ImagePicker";
import { useDraft } from "./useDraft";
import { Button, Card, Input, Label } from "./ui";

/** Only the picture, name and role are edited (2026-12-05). The rest of the
 *  row is carried through untouched, so saving never clears a stored field. */
function toInput(m: TeamMemberRow): MemberInput {
  return {
    full_name: m.full_name,
    slug: m.slug ?? "",
    role: m.role,
    headline: m.headline ?? "",
    location: m.location ?? "",
    bio: m.bio,
    about: m.about ?? "",
    current_work: m.current_work ?? "",
    avatar_url: m.avatar_url,
    website_url: m.website_url,
    email: m.email,
    hobbies: hobbies(m.hobbies),
    links: links(m.links),
    photos: photos(m.photos),
  };
}

/**
 * Add, edit, order and remove team members. The public Team page was removed on
 * 2026-12-09, so visitors see neither the people nor their order.
 */
export function TeamManager({ initial }: { initial: TeamMemberRow[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<MemberInput>(EMPTY_MEMBER);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  // `draft` here is the member form's own state; this is the browser copy of
  // it, so a failed save or a page that goes away does not lose the writing.
  const kept = useDraft(`member:${editing ?? "none"}`, draft, editing !== null);

  function open(member: TeamMemberRow | null) {
    setError(null);
    setSaved(false);
    setEditing(member ? member.id : "new");
    setDraft(member ? toInput(member) : EMPTY_MEMBER);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await attempt(() =>
        editing === "new" ? createMember(draft) : updateMember(editing!, draft));
      if (!res.ok) { setError(res.error); return; }
      kept.markSaved();                    // only after a confirmed write
      setSaved(true);
      setEditing(null);
      router.refresh();
    });
  }

  function remove(m: TeamMemberRow) {
    if (!confirm(`Remove ${m.full_name} from the team? They are also removed from every project.`)) return;
    startTransition(async () => {
      const res = await attempt(() => deleteMember(m.id));
      if (res.ok) setItems((prev) => prev.filter((it) => it.id !== m.id));
      else setError(res.error);
      router.refresh();
    });
  }

  function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    startTransition(async () => {
      const res = await reorderMembers(next.map((it, i) => ({ id: it.id, position: i + 1 })));
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  const set = <K extends keyof MemberInput>(key: K, value: MemberInput[K]) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <div className="grid grid-cols-1 gap-6">
      <EditorBar
        title="Team"
        description="The people on /team and beside each project: a picture, a name and a role. The order here is the order shown."
        state={
          error ? { kind: "error", text: error }
            : pending ? { kind: "saving" }
              : saved ? { kind: "saved" }
                : kept.dirty ? { kind: "dirty" }
                  : { kind: "idle" } satisfies EditorState
        }
      >
        {editing ? (
          <>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={pending}>Cancel</Button>
            <Button onClick={save} disabled={pending || !draft.full_name.trim()}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </>
        ) : (
          <Button onClick={() => open(null)} disabled={pending}>+ Add member</Button>
        )}
      </EditorBar>

      {editing && kept.pending && (
        <DraftNotice
          savedAt={kept.pending.savedAt}
          onRestore={() => { setDraft(kept.pending!.value); kept.discard(); }}
          onDiscard={kept.discard}
        />
      )}

      {editing && (
        <Card className="grid grid-cols-1 gap-8 p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <ImagePicker label="Photo" value={draft.avatar_url} onChange={(url) => set("avatar_url", url)} prefix="team" />
            <div className="grid grid-cols-1 gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><Label htmlFor="m-name">Name</Label><Input id="m-name" value={draft.full_name} onChange={(e) => set("full_name", e.target.value)} /></div>
                <div><Label htmlFor="m-role">Role</Label><Input id="m-role" value={draft.role} onChange={(e) => set("role", e.target.value)} placeholder="Autonomous flight" /></div>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={save} disabled={pending || !draft.full_name.trim()}>{pending ? "Saving…" : "Save"}</Button>
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={pending}>Cancel</Button>
          </div>
        </Card>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-16 text-center text-[var(--muted)]">No team members yet.</div>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {items.map((m, i) => (
            <li key={m.id}>
              <Card className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex flex-col">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label={`Move ${m.full_name} up`} className="min-h-6 px-1 text-[var(--muted)] disabled:opacity-30">▲</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1 || pending} aria-label={`Move ${m.full_name} down`} className="min-h-6 px-1 text-[var(--muted)] disabled:opacity-30">▼</button>
                </div>
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-2)]">
                  {m.avatar_url
                    ? <Image src={m.avatar_url} alt="" fill sizes="48px" className="object-cover" />
                    : <span className="font-display flex h-full w-full items-center justify-center text-lg">{m.full_name.charAt(0)}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.full_name}</p>
                  <p className="wrap-anywhere text-xs text-[var(--muted)]">
                    {m.role || "No role yet"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="outline" onClick={() => open(m)} disabled={pending}>Edit</Button>
                  <Button variant="danger" onClick={() => remove(m)} disabled={pending}>Remove</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
