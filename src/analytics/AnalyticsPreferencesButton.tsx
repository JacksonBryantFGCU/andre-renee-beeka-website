"use client";

import { openAnalyticsPreferences } from "./consent";

/**
 * The footer control that reopens the analytics preference surface.
 *
 * A visitor who declined — or who allowed and changed their mind — needs a way
 * back. This is it: one plain text button in the footer's legal line, styled
 * like the legal text around it rather than as a call to action, and rendered
 * unconditionally so its position never moves.
 *
 * It renders even when no consent-gated provider is configured. That is
 * deliberate: the control describes a promise the site keeps regardless of
 * which providers happen to be switched on for a given deployment, and a
 * footer link that appears and disappears with an environment variable would
 * be worse than one that always works.
 */
export function AnalyticsPreferencesButton({ className }: { className?: string }) {
  return (
    <button
      className={className}
      onClick={openAnalyticsPreferences}
      type="button"
    >
      Analytics preferences
    </button>
  );
}
