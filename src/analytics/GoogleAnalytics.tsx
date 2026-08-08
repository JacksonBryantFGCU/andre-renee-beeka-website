"use client";

import { useEffect } from "react";
import {
  googleTagSrc,
  initializeGoogleAnalytics,
  sendGoogleAnalyticsPageView,
} from "./google-gtag";

/**
 * GA4 — Standard, direct gtag, no Tag Manager.
 *
 * This component renders **only** when the visitor has chosen "Allow
 * analytics". Before that the tag is not on the page, no request is made to
 * Google, and no `_ga` cookie can exist. Consent is enforced by the parent
 * (`AnalyticsProviders`) rather than by a flag inside the tag, because the
 * strongest version of "GA4 is off" is "GA4 was never loaded".
 *
 * GTM is deliberately not used: it would put a second, externally-editable
 * configuration surface in front of the property, and every tag added through
 * that surface would bypass the event contract this phase exists to enforce.
 *
 * Everything sent to Google is defined in `google-gtag.ts` — see that module
 * for the Consent Mode defaults and the advertising features that are
 * explicitly switched off.
 *
 * ## Page views
 *
 * GA4's automatic page view is disabled (`send_page_view: false`) and replaced
 * with one sent per pathname change. The reason is `location.href`: GA4's own
 * page view would report the full URL including any query string, and this
 * site has a Checkout return URL carrying a Stripe Session ID. Sending our own
 * means the value is built from origin + pathname and can never contain one.
 * (GA4 is not loaded on `/purchase` at all — this is the second guard.)
 *
 * The `pathname` arrives as a prop rather than from `usePathname()` here, so
 * this component stays trivially renderable in a test with no router context.
 */
export function GoogleAnalytics({
  measurementId,
  pathname,
}: {
  measurementId: string;
  pathname: string;
}) {
  useEffect(() => {
    initializeGoogleAnalytics(window, measurementId);
  }, [measurementId]);

  // One page view per path. The effect runs after the tag script has been
  // inserted; commands issued before the library loads are queued on
  // `dataLayer` and replayed, which is what the queue is for.
  useEffect(() => {
    sendGoogleAnalyticsPageView(window, pathname);
  }, [pathname]);

  return <script async src={googleTagSrc(measurementId)} />;
}
