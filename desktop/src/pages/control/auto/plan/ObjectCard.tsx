// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). One click does what it says on an unselected card; Remove asks
// first there (CardRemoveButton).

// This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). Redesign v3 page 11: rounded cards; the corner tag in sentence case.

/**
 * One object's card in the editor's form: the room, an obstacle, a point, the
 * start — framed on all four sides so it reads as a thing, and framed in
 * --primary, two pixels, all four sides, while it is the selected one.
 *
 * ONLY THE SELECTED OBJECT'S FIELDS ARE EDITABLE; every other card's fields
 * show their numbers read-only (fields.tsx), so a stray drag or keystroke
 * changes nothing. Touching a card that is not selected SELECTS it.
 *
 * ONE CLICK DOES WHAT IT SAYS (2026-12-05, the owner — it replaces the
 * 2026-09-29 rule that the click selecting a card did only that). A press on
 * a button or a checkbox of an unselected card selects the card AND acts: ↑,
 * ↓, End here, a checkbox. A normal-looking button that did nothing the first
 * time read as broken, and each of these is undone with one more click, and
 * nothing reaches the agent before Save mission. REMOVE IS THE EXCEPTION: it
 * loses work, so on a card the same press selected it asks first
 * (CardRemoveButton: "Remove P3? Remove · Keep"); on the selected card it is
 * one click as before. A field clicked or tabbed into selects its object and
 * is editable at once, as before.
 *
 * Nothing selected (a click on empty floor, or anywhere in the form outside a
 * card — MissionEditor) means every object is shown equally, on the map and
 * here, and none of them can be changed until one is picked.
 */

import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { SmallButton } from "./fields";

/** Whether the click now under way began by selecting this card (CardRemoveButton). */
const SelectedByThisPress = createContext<{ press: RefObject<boolean>; selected: boolean } | null>(null);

/** Marks a card, so a click outside every card can clear the selection. */
export const CARD_ATTR = "data-object-card";

export function ObjectCard({ selected, flagged = false, onSelect, label, as = "li", children, className = "" }: {
  selected: boolean;
  /** The agent reports a problem with it: a red frame while not selected. */
  flagged?: boolean;
  onSelect: () => void;
  /** What it is, for a screen reader: "Obstacle Bench", "The room". */
  label: string;
  as?: "li" | "section";
  children: ReactNode;
  className?: string;
}) {
  // True from a press that selected this card until that click is done.
  const press = useRef(false);

  // NO SCROLL INTO VIEW (removed 2026-09-29). Selecting from the map used to
  // scroll this card into view — and scrollIntoView scrolls EVERY scrolling
  // ancestor, so adding a point by clicking the map (the new point is
  // selected as it is made) jumped the whole page, or the full-screen view,
  // away from the map to the Path list. The selected object's numbers are
  // already under the map (MissionEditor, "below"), so the card never needs
  // to come to you.

  const Tag = as;
  return (
    <Tag
      {...{ [CARD_ATTR]: "" }}
      aria-label={`${label}${selected ? " — selected" : ""}`}
      aria-current={selected || undefined}
      onPointerDownCapture={(e) => {
        press.current = !selected && e.button === 0;
        if (press.current) onSelect();
      }}
      // Bubbling, so it runs after the button's own handler has read `press`.
      onClick={() => { press.current = false; }}
      onFocusCapture={() => { if (!selected) onSelect(); }}
      // A 1 px frame in --muted (measured 7.27:1 on --surface-2 light, 8.03:1
      // dark — it clearly reads as a thing), and 2 px of --primary on all
      // four sides when selected (6.07:1 light, 3.95:1 dark — both over the
      // 3:1 a non-text boundary needs). The padding gives back the extra pixel, so
      // selecting never shifts a card's contents.
      className={`grid gap-2 rounded-lg bg-[var(--surface-2)] ${
        selected ? "border-2 border-[var(--primary)] p-[9px]"
        : flagged ? "border-2 border-[var(--status-critical)] p-[9px]"
        : "border border-[var(--muted)] p-[10px] hover:border-[var(--foreground)]"} ${className}`}
    >
      <SelectedByThisPress.Provider value={{ press, selected }}>{children}</SelectedByThisPress.Provider>
    </Tag>
  );
}

/** The corner tag: "Selected", or what a click will do. */
export function CardState({ selected }: { selected: boolean }) {
  return selected
    ? <span className="text-xs font-semibold text-[var(--heading)]">Selected</span>
    : <span className="text-xs text-[var(--muted)]">Click to select and edit</span>;
}

/**
 * Remove, on a card. On the selected card: one click removes, as it always did.
 * On a card the same press has just selected: it asks first — "Remove P3?",
 * then Remove or Keep — because removing loses the object's label, place and
 * numbers, and the press was aimed at a card that was not being edited.
 * Keep takes focus, so Enter or Space on the question keeps the object.
 */
export function CardRemoveButton({ name, onRemove }: { name: string; onRemove: () => void }) {
  const card = useContext(SelectedByThisPress);
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLSpanElement>(null);
  // Another object selected: the question goes with it.
  useEffect(() => { if (card && !card.selected) setAsking(false); }, [card, card?.selected]);
  useEffect(() => { if (asking) keep.current?.querySelector<HTMLButtonElement>("button:last-child")?.focus(); }, [asking]);
  if (asking) {
    return (
      <span ref={keep} role="group" aria-label={`Remove ${name}?`} className="inline-flex flex-wrap items-center gap-1">
        <span className="text-xs font-semibold">Remove {name}?</span>
        <SmallButton tone="danger" onClick={() => { setAsking(false); onRemove(); }}>Remove</SmallButton>
        <SmallButton onClick={() => setAsking(false)}>Keep</SmallButton>
      </span>
    );
  }
  return (
    <SmallButton tone="danger" onClick={() => (card?.press.current ? setAsking(true) : onRemove())}>Remove</SmallButton>
  );
}
