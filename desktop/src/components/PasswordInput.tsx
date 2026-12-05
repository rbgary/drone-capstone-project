// This file was created on 12/05/2026 with the assistance of Claude Code in VS Code
// (Claude Opus 5.5, Anthropic, 2026). A password field with an eye button to show what was typed.

/**
 * A password input with a Show/Hide button inside its right edge.
 *
 * - The button never takes the caret: pressing it (mousedown) is kept from
 *   moving focus, so the operator can look and carry on typing.
 * - It is type="button", so it can never submit the sign-in form.
 * - While shown, the text is an ordinary input — so spellcheck, autocorrect
 *   and autocapitalise are switched off: a spellchecker must never be handed
 *   a password to check.
 * - autoComplete stays as given ("current-password"), so a password manager
 *   still recognises the field either way.
 */

import { useState, type InputHTMLAttributes } from "react";

export function PasswordInput({ className = "", ...input }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input
        {...input}
        type={shown ? "text" : "password"}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        className={`${className} w-full pr-11`}
      />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        title={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
      >
        <EyeIcon crossed={shown} />
      </button>
    </span>
  );
}

/** An eye; crossed out while the password is shown (pressing it hides it). */
function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2}
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M3 3l18 18" />}
    </svg>
  );
}
