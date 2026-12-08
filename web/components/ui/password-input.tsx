// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A password field with an eye button to show what was typed.

"use client";

/**
 * A password input with a Show/Hide button inside its right edge — the same
 * control as the desktop app's (desktop/src/components/PasswordInput.tsx).
 *
 * - The button never takes the caret: pressing it (mousedown) is kept from
 *   moving focus, so the reader can look and carry on typing. A keyboard user
 *   reaches it with Tab and presses it like any button.
 * - It is type="button", so it can never submit the form.
 * - While shown, the text is an ordinary input — so spellcheck, autocorrect
 *   and autocapitalise are switched off: a browser's spellchecker (some send
 *   text to a server) must never be handed a password.
 * - autoComplete stays as given, so a password manager still fills it.
 * - 44 px wide, like every other tap target on the site.
 */

import { useState, type InputHTMLAttributes } from "react";

export function PasswordInput({ className = "", wrapperClassName = "", ...input }:
  Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
    /** Spacing around the field (a margin), so the button stays centred on the input. */
    wrapperClassName?: string;
  }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={`relative ${wrapperClassName}`}>
      <input
        {...input}
        type={shown ? "text" : "password"}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        className={`${className} pr-12`}
      />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        title={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[var(--muted)] hover:text-[var(--foreground)]"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}
