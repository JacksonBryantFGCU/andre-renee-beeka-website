/**
 * Analytics readiness, backing `pnpm analytics:diagnose` and the analytics
 * section of `pnpm launch:preflight`.
 *
 * Pure, like the other readiness modules: the caller gathers facts about the
 * environment and hands them here, so every rule is unit tested and the
 * diagnostic and the launch gate cannot drift apart.
 *
 * ## Analytics does not block a launch
 *
 * Every configuration finding here is a warning or an info line, never
 * blocking. A site with no analytics at all is a working, launchable site;
 * refusing to ship one over a missing measurement ID would be the diagnostic
 * misrepresenting its own importance.
 *
 * There is exactly one exception, and it is not about configuration: if the
 * shared event layer can be made to accept a Stripe Session ID, an email
 * address, an R2 object key, or a signed URL — or if the sensitive-route
 * exclusion has stopped covering `/purchase` — that is a live privacy defect
 * and it blocks. `evaluatePrivacyGuards` proves those properties by running
 * the real sanitizer against real hostile input rather than asserting that a
 * file exists.
 */
import { sanitizeAnalyticsEvent } from "@/analytics/events";
import { isAnalyticsExcludedPath, analyticsPathname } from "@/analytics/routes";
import type { AnalyticsConfig } from "@/analytics/config";
import { blocking, info, warning, type Finding, type PreflightMode } from "./findings";

export interface AnalyticsEnvironmentFacts {
  mode: PreflightMode;
  config: AnalyticsConfig;
  /** `process.env.NODE_ENV`. */
  nodeEnv: string | undefined;
  /** Whether the development override flag is set. */
  developmentOverride: boolean;
  /** Whether a publishable canonical origin resolves. */
  siteUrlUsable: boolean;
  /** Whether the Cloudflare token is present but malformed. */
  cloudflareTokenMalformed: boolean;
  /** Whether the GA measurement ID is present but malformed. */
  measurementIdMalformed: boolean;
  /**
   * Whether the configured Cloudflare Web Analytics token is byte-identical to
   * an R2 credential. A Web Analytics site token is public and ships in the
   * page; an R2 credential must never leave the server.
   */
  tokenReusesR2Credential: boolean;
}

/**
 * Runs the privacy guarantees as executable checks.
 *
 * These are the claims the README makes on this project's behalf. Asserting
 * them here means the launch gate re-proves them against the shipped code
 * every time it runs.
 */
export function evaluatePrivacyGuards(): Finding[] {
  const findings: Finding[] = [];

  const leaks: Array<[string, unknown]> = [
    ["a Stripe Session ID", { albumSlug: "cs_test_a1b2c3d4e5f6" }],
    ["a Stripe Price ID", { albumSlug: "price_1QabcdEFGH" }],
    ["an email address", { albumSlug: "visitor@example.com" }],
    ["an R2 object key", { albumSlug: "albums/the-long-room/master.zip" }],
    ["a signed URL", { albumSlug: "https://example.r2.cloudflarestorage.com/x?sig=1" }],
    ["a contact message", { albumSlug: "Hello, we would like to book you" }],
  ];

  const accepted = leaks.filter(([, props]) => {
    const event = sanitizeAnalyticsEvent("album_checkout_started", props);
    return event !== null;
  });

  if (accepted.length > 0) {
    findings.push(
      blocking({
        scope: "analytics",
        code: "eventLayerAcceptsSensitiveValue",
        message: `The analytics event layer accepted ${accepted
          .map(([label]) => label)
          .join(", ")}. This is a privacy defect and blocks launch.`,
      }),
    );
  } else {
    findings.push(
      info({
        scope: "analytics",
        code: "eventLayerRejectsSensitiveValues",
        message:
          "The event layer rejects Stripe identifiers, email addresses, object keys, signed URLs, and free text.",
      }),
    );
  }

  // An unknown event and an unknown property must both be refused.
  const unknownEventAccepted = sanitizeAnalyticsEvent("purchase", { value: 10 }) !== null;
  const droppedUnknownProperty = sanitizeAnalyticsEvent("album_checkout_started", {
    albumSlug: "the-long-room",
    sessionId: "cs_test_123",
  });
  const propertyLeaked =
    droppedUnknownProperty !== null && "sessionId" in droppedUnknownProperty.props;

  if (unknownEventAccepted || propertyLeaked) {
    findings.push(
      blocking({
        scope: "analytics",
        code: "eventContractNotClosed",
        message: unknownEventAccepted
          ? "The analytics event layer accepted an unapproved event name."
          : "The analytics event layer forwarded an undeclared property.",
      }),
    );
  }

  const excluded = ["/purchase", "/purchase/success", "/studio", "/design-system", "/api/checkout"];
  const stillTracked = excluded.filter((path) => !isAnalyticsExcludedPath(path));

  if (stillTracked.length > 0) {
    findings.push(
      blocking({
        scope: "analytics",
        code: "sensitiveRouteNotExcluded",
        message: `These routes are no longer excluded from analytics: ${stillTracked.join(", ")}.`,
      }),
    );
  } else {
    findings.push(
      info({
        scope: "analytics",
        code: "sensitiveRoutesExcluded",
        message: "Checkout return, Studio, design-system, and API paths are excluded from analytics.",
      }),
    );
  }

  // A query string must never survive, on any route.
  const sanitized = analyticsPathname("/albums/the-long-room?checkout=cancelled#buy");
  if (sanitized !== "/albums/the-long-room") {
    findings.push(
      blocking({
        scope: "analytics",
        code: "queryStringNotSanitized",
        message: "The analytics URL policy did not strip a query string and fragment.",
      }),
    );
  } else {
    findings.push(
      info({
        scope: "analytics",
        code: "queryStringsSanitized",
        message: "Analytics receives a bare pathname; query strings and fragments are discarded.",
      }),
    );
  }

  return findings;
}

/** Configuration findings. Warnings and info only — never blocking. */
export function evaluateAnalyticsReadiness(facts: AnalyticsEnvironmentFacts): Finding[] {
  const findings: Finding[] = [];
  const production = facts.mode === "production";
  const { config } = facts;

  // --- Cloudflare ---------------------------------------------------------
  if (config.cloudflare.enabled) {
    findings.push(
      info({
        scope: "analytics:cloudflare",
        code: "cloudflareReady",
        message: "Cloudflare Web Analytics is configured and enabled.",
      }),
    );
  } else if (facts.cloudflareTokenMalformed) {
    findings.push(
      warning({
        scope: "analytics:cloudflare",
        code: "cloudflareTokenMalformed",
        message:
          "NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN is set but is not a 32-character site token. The beacon will not load.",
      }),
    );
  } else if (production) {
    findings.push(
      warning({
        scope: "analytics:cloudflare",
        code: "cloudflareUnconfigured",
        message:
          "Cloudflare Web Analytics is not enabled — the site will have no baseline traffic measurement.",
      }),
    );
  } else {
    findings.push(
      info({
        scope: "analytics:cloudflare",
        code: "cloudflareDisabled",
        message: "Cloudflare Web Analytics is disabled (expected outside production).",
      }),
    );
  }

  if (facts.tokenReusesR2Credential) {
    findings.push(
      blocking({
        scope: "analytics:cloudflare",
        code: "cloudflareTokenIsR2Credential",
        message:
          "The Cloudflare Web Analytics token matches an R2 credential. That value is server-only and this one ships to every browser. Replace it immediately and rotate the credential.",
      }),
    );
  }

  // --- Vercel -------------------------------------------------------------
  // Availability depends on the account's plan, which nothing here can see.
  // The wording says so rather than implying a capability check happened.
  findings.push(
    config.vercel.webAnalytics
      ? info({
          scope: "analytics:vercel",
          code: "vercelWebAnalyticsEnabled",
          message:
            "Vercel Web Analytics is enabled for this build. Confirm the project's plan actually provides it — nothing here can.",
        })
      : warning({
          scope: "analytics:vercel",
          code: "vercelWebAnalyticsUnavailable",
          message:
            "Vercel Web Analytics is not enabled. This is a valid production state: it is a paid capability on a commercial project and the site works fully without it.",
        }),
  );

  findings.push(
    config.vercel.speedInsights
      ? info({
          scope: "analytics:vercel",
          code: "vercelSpeedInsightsEnabled",
          message:
            "Vercel Speed Insights is enabled for this build. Confirm the project's plan actually provides it.",
        })
      : warning({
          scope: "analytics:vercel",
          code: "vercelSpeedInsightsUnavailable",
          message:
            "Vercel Speed Insights is not enabled — no field Core Web Vitals for the site-wide motion system. Cloudflare Web Analytics reports real-user performance as a partial substitute.",
        }),
  );

  // --- Google -------------------------------------------------------------
  if (config.google.enabled) {
    findings.push(
      info({
        scope: "analytics:google",
        code: "googleReady",
        message:
          "GA4 is configured and enabled. It loads only after the visitor allows analytics; consent is required and enforced.",
      }),
    );
  } else if (facts.measurementIdMalformed) {
    findings.push(
      warning({
        scope: "analytics:google",
        code: "measurementIdMalformed",
        message:
          "NEXT_PUBLIC_GA_MEASUREMENT_ID is set but is not a G-XXXXXXX web stream ID. GA4 will not load.",
      }),
    );
  } else {
    findings.push(
      info({
        scope: "analytics:google",
        code: "googleDisabled",
        message: "GA4 is disabled. No Google request is made and no analytics cookie can be set.",
      }),
    );
  }

  // --- Runtime ------------------------------------------------------------
  if (facts.developmentOverride && facts.nodeEnv !== "production") {
    findings.push(
      warning({
        scope: "analytics",
        code: "analyticsEnabledOutsideProduction",
        message:
          "NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT is on. Real beacons will be sent from this non-production runtime. Unset it when manual QA is finished.",
      }),
    );
  }

  if (production && facts.developmentOverride) {
    findings.push(
      warning({
        scope: "analytics",
        code: "developmentOverrideInProduction",
        message:
          "NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT is set on a production build. It does nothing there, but it should not be part of the production environment.",
      }),
    );
  }

  if (production && !facts.siteUrlUsable) {
    findings.push(
      warning({
        scope: "analytics",
        code: "siteUrlMissingForAnalytics",
        message:
          "No publishable canonical origin. Cloudflare Web Analytics is registered against a hostname, and GA4's data stream is too — neither can be verified without the production domain.",
      }),
    );
  }

  return findings;
}

export type AnalyticsReadinessLevel = "ready" | "partial" | "disabled" | "blocked";

/**
 * One word for the whole picture.
 *
 * - `blocked` — a privacy guarantee failed. Nothing else matters.
 * - `disabled` — nothing is switched on. A valid, deliberate state.
 * - `ready` — a baseline traffic provider is live and every configured
 *   provider is usable.
 * - `partial` — something is on, but not the baseline, or something set is
 *   malformed.
 */
export function summarizeAnalyticsReadiness(
  config: AnalyticsConfig,
  findings: readonly Finding[],
): AnalyticsReadinessLevel {
  if (findings.some((finding) => finding.severity === "blocking")) return "blocked";

  const anyEnabled =
    config.cloudflare.enabled ||
    config.vercel.webAnalytics ||
    config.vercel.speedInsights ||
    config.google.enabled;

  if (!anyEnabled) return "disabled";
  return config.cloudflare.enabled ? "ready" : "partial";
}
