"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { AnalyticsConsentBanner } from "./AnalyticsConsent";
import { CloudflareAnalytics } from "./CloudflareAnalytics";
import { GoogleAnalytics } from "./GoogleAnalytics";
import { VercelSpeedInsights, VercelWebAnalytics } from "./VercelAnalytics";
import { hydrateAnalyticsConsent, isAnalyticsAllowed } from "./consent";
import { denyGoogleAnalyticsStorage, sendGoogleAnalyticsEvent } from "./google-gtag";
import { isAnalyticsExcludedPath } from "./routes";
import { registerAnalyticsDispatcher } from "./track";
import { useAnalyticsConsent } from "./useAnalyticsConsent";
import { sendVercelEvent } from "./vercel-beacon";
import type { AnalyticsConfig } from "./config";

/**
 * The site's single analytics boundary, mounted once in the root layout as a
 * sibling of `MotionProvider` — not inside it.
 *
 * Being a sibling matters: `MotionProvider` is the one Motion boundary for the
 * whole site and Phase 12 tuned exactly what it wraps. Analytics has no
 * business inside that tree, animates nothing, and converts no Server
 * Component — it receives an already-resolved, public-safe `config` object as
 * a prop, because `src/seo/__tests__/route-safety.test.ts` forbids every
 * Client Component in this repository from reading the environment directly.
 *
 * This component renders no visible UI other than the consent surface, and
 * uses only client-side hooks, so every statically rendered route stays
 * static.
 *
 * ## Excluded routes
 *
 * On `/purchase`, `/studio`, `/design-system`, and `/api`, **no provider is
 * mounted at all** — see `routes.ts` for why that is the safer choice than
 * trusting each provider to respect a sanitized URL. `trackAnalyticsEvent`
 * independently refuses to dispatch there.
 *
 * The consent surface is exempt from that exclusion when the visitor has
 * explicitly reopened it, so the footer control works everywhere it is
 * visible.
 *
 * ## Consent
 *
 * GA4 is the only consent-gated provider. Cloudflare's beacon is cookieless
 * and identifier-free, and Vercel's clients run on their own documented model;
 * folding either behind Google's consent state would be a claim this codebase
 * cannot support. See `consent.ts` and the README.
 */
export function AnalyticsProviders({ config }: { config: AnalyticsConfig }) {
  const pathname = usePathname() ?? "/";
  const consent = useAnalyticsConsent();

  // The store starts at `unset` on both server and client; this is what makes
  // a returning visitor's stored choice take effect.
  useEffect(() => {
    hydrateAnalyticsConsent();
  }, []);

  const excluded = isAnalyticsExcludedPath(pathname);
  const analyticsAllowed = isAnalyticsAllowed(consent.state);

  const cloudflareOn = config.cloudflare.enabled && config.cloudflare.token !== null && !excluded;
  const vercelOn = config.vercel.webAnalytics && !excluded;
  const speedInsightsOn = config.vercel.speedInsights && !excluded;
  const googleOn =
    config.google.enabled && config.google.measurementId !== null && analyticsAllowed && !excluded;

  // Vercel receives custom events whenever Web Analytics is on. Its client is
  // first-party and same-origin; the payload is the sanitizer's output only.
  useEffect(() => {
    if (!vercelOn) return;
    return registerAnalyticsDispatcher("vercel", (event) => sendVercelEvent(window, event));
  }, [vercelOn]);

  // GA4 receives custom events only while consent is allowed. Unregistering on
  // withdrawal is what stops events at the source; `denyGoogleAnalyticsStorage`
  // additionally tells an already-loaded tag to stop using storage, since a
  // script cannot be unloaded from a live page.
  useEffect(() => {
    if (!googleOn) return;
    return registerAnalyticsDispatcher("google", (event) => sendGoogleAnalyticsEvent(window, event));
  }, [googleOn]);

  useEffect(() => {
    if (consent.state === "essential") denyGoogleAnalyticsStorage(window);
  }, [consent.state]);

  // Shown unprompted only when no choice has been made and there is a
  // consent-gated provider to make a choice about; shown on request from the
  // footer at any time, on any route.
  const consentDecisionPending =
    consent.state === "unset" && config.google.enabled && !excluded;
  const showConsent = consent.preferencesOpen || consentDecisionPending;

  return (
    <>
      {cloudflareOn ? <CloudflareAnalytics token={config.cloudflare.token as string} /> : null}
      {vercelOn ? <VercelWebAnalytics /> : null}
      {speedInsightsOn ? <VercelSpeedInsights /> : null}
      {googleOn ? (
        <GoogleAnalytics
          measurementId={config.google.measurementId as string}
          pathname={pathname}
        />
      ) : null}
      {showConsent ? <AnalyticsConsentBanner reopened={consent.preferencesOpen} /> : null}
    </>
  );
}
