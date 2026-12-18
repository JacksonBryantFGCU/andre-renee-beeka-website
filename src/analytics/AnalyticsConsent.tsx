"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { closeAnalyticsPreferences, setAnalyticsConsent } from "./consent";

/**
 * The analytics preference surface.
 *
 * ## Deliberately not a modal
 *
 * It is a `region`, not a `dialog`. Nothing is blocked, nothing is dimmed,
 * there is no focus trap, and the visitor can read the whole site, play a
 * preview, and complete a purchase without answering it. A focus trap is only
 * justified when the surface genuinely owns the interaction, and this one does
 * not — trapping keyboard focus in an analytics prompt would be a worse
 * accessibility outcome, not a better one.
 *
 * It is fixed to the bottom of the viewport, above nothing but the very
 * bottom of the page, and it is dismissed by either choice — so it cannot sit
 * over a purchase or download control for longer than one click. Purchase and
 * download actions live in page content, never pinned to the viewport, so
 * there is nothing for it to permanently obscure.
 *
 * ## No dark patterns
 *
 * "Allow analytics" and "Essential only" are the same component, the same
 * variant, the same size, in that order, side by side. Neither is pre-selected,
 * neither is styled to be dismissed, and there is no third "manage" step that
 * makes declining slower than accepting. Declining is a complete answer: the
 * banner does not return, and the site behaves identically.
 *
 * No analytics event is emitted by either choice — see `consent.ts`.
 *
 * ## Motion
 *
 * There is no animation here at all, so it is reduced-motion-safe by
 * construction and needs nothing from the Motion system. It also renders
 * outside `MotionProvider`, which keeps the Motion boundary exactly as Phase
 * 12 left it.
 */
export function AnalyticsConsentBanner({
  /** True when the visitor reopened this from the footer rather than it appearing on its own. */
  reopened = false,
}: {
  reopened?: boolean;
}) {
  const headingId = useId();
  const headingRef = useRef<HTMLParagraphElement>(null);

  // Reopening is an explicit request to deal with this now, so focus moves to
  // it. The first, unprompted appearance deliberately does NOT steal focus.
  useEffect(() => {
    if (reopened) headingRef.current?.focus();
  }, [reopened]);

  return (
    <section
      aria-labelledby={headingId}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-hairline bg-amp-black text-cream"
      role="region"
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-[16px] px-[22px] py-[18px] md:flex-row md:items-center md:justify-between md:gap-[28px]">
        <p
          className="m-0 max-w-[62ch] text-[16px] leading-[1.6] text-cream-dim outline-none"
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
        >
          We use optional analytics to understand how visitors use the site and improve it. No
          personal details are collected, and choosing either option keeps every part of the site
          working the same way.
        </p>

        <div className="flex flex-none flex-wrap gap-[12px]">
          <Button onClick={() => setAnalyticsConsent("allowed")} size="md" variant="outlineOnDark">
            Allow analytics
          </Button>
          <Button onClick={() => setAnalyticsConsent("essential")} size="md" variant="outlineOnDark">
            Essential only
          </Button>
          {reopened ? (
            <Button
              className="border-transparent"
              onClick={closeAnalyticsPreferences}
              size="md"
              variant="outlineOnDark"
            >
              Close
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
