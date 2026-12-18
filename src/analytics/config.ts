/**
 * Analytics provider enablement.
 *
 * ## Where this runs
 *
 * `readAnalyticsConfig()` reads `process.env` and is therefore called from
 * **Server Components and Node scripts only** — the root layout calls it once
 * and passes the resolved, public-safe object down to the client boundary as a
 * prop. `src/seo/__tests__/route-safety.test.ts` asserts that no
 * `"use client"` file in this repository contains `process.env`, and analytics
 * is not an exception to that rule.
 *
 * `resolveAnalyticsConfig()` is the pure half: it takes a plain record and
 * returns the decision, so every enablement rule below is unit-tested without
 * mutating the real environment.
 *
 * ## The rules, and why they are this strict
 *
 * A provider is enabled only when **all** of these hold:
 *
 *   1. Its `NEXT_PUBLIC_ENABLE_*` flag is exactly `"true"`.
 *   2. Its identifier (site token / measurement ID) is present and
 *      shape-valid, where it needs one.
 *   3. The runtime is production — or `NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT`
 *      is `"true"`, which exists so the manual QA in the README can actually
 *      be performed against a local server. `pnpm analytics:diagnose` warns
 *      whenever that override is on.
 *
 * Anything missing, malformed, or unset disables that provider and nothing
 * else. There is no "enable everything" switch, no shared secret, and no
 * server-side credential: every value here is public by construction, which is
 * why all of them carry the `NEXT_PUBLIC_` prefix.
 *
 * Under `NODE_ENV=test` every provider is off regardless of configuration, so
 * a stray `.env` value can never make the test suite emit real traffic.
 */

export interface CloudflareAnalyticsConfig {
  /** Whether the beacon should be rendered. */
  enabled: boolean;
  /** The Web Analytics site token, or `null` when absent/malformed. */
  token: string | null;
}

export interface VercelAnalyticsConfig {
  /** Vercel Web Analytics — page/visitor analytics for this deployment. */
  webAnalytics: boolean;
  /** Vercel Speed Insights — Core Web Vitals from real visitors. */
  speedInsights: boolean;
}

export interface GoogleAnalyticsConfig {
  /**
   * Whether GA4 is configured and switched on. This is **not** permission to
   * load it: GA4 additionally requires the visitor's analytics consent, which
   * is a runtime state and deliberately not part of this object.
   */
  enabled: boolean;
  /** The `G-XXXXXXX` measurement ID, or `null` when absent/malformed. */
  measurementId: string | null;
}

export interface AnalyticsConfig {
  cloudflare: CloudflareAnalyticsConfig;
  vercel: VercelAnalyticsConfig;
  google: GoogleAnalyticsConfig;
}

/** Everything off. The value the site ships with when nothing is configured. */
export const DISABLED_ANALYTICS_CONFIG: AnalyticsConfig = {
  cloudflare: { enabled: false, token: null },
  vercel: { webAnalytics: false, speedInsights: false },
  google: { enabled: false, measurementId: null },
};

/** The environment variables this module reads. Nothing else is consulted. */
export const ANALYTICS_ENV_KEYS = [
  "NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN",
  "NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS",
  "NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS",
  "NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS",
  "NEXT_PUBLIC_GA_MEASUREMENT_ID",
  "NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS",
  "NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT",
] as const;

export type AnalyticsEnv = Partial<Record<(typeof ANALYTICS_ENV_KEYS)[number] | "NODE_ENV", string | undefined>>;

/**
 * A GA4 measurement ID. Web data streams are `G-` followed by an
 * alphanumeric id; the `UA-` (Universal Analytics) and `AW-`/`GT-` (Ads / Tag)
 * forms are rejected outright, because none of them belongs in this project.
 */
export function isValidMeasurementIdShape(value: string): boolean {
  return /^G-[A-Z0-9]{6,15}$/.test(value.trim().toUpperCase());
}

/**
 * A Cloudflare Web Analytics site token. Cloudflare issues a 32-character
 * lowercase hex string. The check is shape-only: a token is public (it ships
 * in the page) and nothing here can prove it belongs to this site.
 *
 * This deliberately rejects anything containing punctuation, which is the
 * shape an R2 access key, an R2 endpoint URL, or a Cloudflare API token takes
 * — none of which is a Web Analytics identifier and none of which may ever be
 * exposed to a browser.
 */
export function isValidCloudflareTokenShape(value: string): boolean {
  return /^[a-f0-9]{32}$/i.test(value.trim());
}

function flag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

function cleaned(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Whether *any* analytics may run in this runtime at all.
 *
 * Production only, unless explicitly overridden for local QA. `test` can never
 * be overridden — a test run must never be able to emit a beacon.
 */
export function isAnalyticsRuntimeAllowed(env: AnalyticsEnv): boolean {
  const nodeEnv = env.NODE_ENV;
  if (nodeEnv === "test") return false;
  if (nodeEnv === "production") return true;
  return flag(env.NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT);
}

/** Pure enablement decision. See the module note for the rules. */
export function resolveAnalyticsConfig(env: AnalyticsEnv): AnalyticsConfig {
  const runtimeAllowed = isAnalyticsRuntimeAllowed(env);

  const rawToken = cleaned(env.NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN);
  const token = rawToken && isValidCloudflareTokenShape(rawToken) ? rawToken : null;

  const rawMeasurementId = cleaned(env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
  const measurementId =
    rawMeasurementId && isValidMeasurementIdShape(rawMeasurementId)
      ? rawMeasurementId.toUpperCase()
      : null;

  return {
    cloudflare: {
      enabled: runtimeAllowed && flag(env.NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS) && token !== null,
      token,
    },
    vercel: {
      webAnalytics: runtimeAllowed && flag(env.NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS),
      speedInsights: runtimeAllowed && flag(env.NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS),
    },
    google: {
      enabled: runtimeAllowed && flag(env.NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS) && measurementId !== null,
      measurementId,
    },
  };
}

/**
 * Reads the real environment. **Server/Node only** — never call this from a
 * Client Component.
 *
 * The `process.env.NEXT_PUBLIC_*` references are written out in full rather
 * than looked up dynamically because Next.js inlines these at build time by
 * literal match; a computed key would resolve to `undefined` in the browser
 * bundle and silently disable everything.
 */
export function readAnalyticsConfig(): AnalyticsConfig {
  return resolveAnalyticsConfig({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: process.env.NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN,
    NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: process.env.NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS,
    NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: process.env.NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS,
    NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: process.env.NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS,
    NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT: process.env.NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT,
  });
}

/** True when at least one provider would load. Used by the diagnostics. */
export function isAnyAnalyticsEnabled(config: AnalyticsConfig): boolean {
  return (
    config.cloudflare.enabled ||
    config.vercel.webAnalytics ||
    config.vercel.speedInsights ||
    config.google.enabled
  );
}

/**
 * `a1b2…9f0e` — enough to confirm which token is configured, not enough to
 * copy out of a shared terminal log. Mirrors `maskEmail` in the launch
 * findings module.
 */
export function maskIdentifier(value: string): string {
  if (value.length <= 8) return `${value.slice(0, 2)}…`;
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}
