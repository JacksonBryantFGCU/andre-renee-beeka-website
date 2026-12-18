"use client";

import { openAnalyticsPreferences } from "./consent";

/**
 * The footer control that reopens the analytics preference surface.
 *
 * A visitor who declined — or who allowed and changed their mind — needs a way
 * back. This is it: one plain text button in the footer's legal line, styled
 * like the legal text around it rather than as a call to action.
 *
 * The footer shows it whenever at least one analytics provider is switched
 * on, consent-gated or not, so the control's position stays the same across
 * those deployments. With every provider off the footer leaves it out: the
 * site then shows nothing about analytics at all.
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
