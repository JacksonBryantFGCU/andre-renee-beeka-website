/**
 * The exact hosts each analytics provider needs, and nothing more.
 *
 * ## Conditional by design
 *
 * These hosts are added to the Content-Security-Policy **only when the
 * corresponding provider is enabled for the build**. A deployment with no
 * analytics ships exactly the policy it shipped before this phase; a
 * deployment with only Cloudflare enabled allows only Cloudflare's two hosts.
 * Nothing is allow-listed "just in case", no wildcard is introduced, and
 * `'unsafe-eval'` remains development-only.
 *
 * The trade-off is that changing an analytics environment variable changes the
 * CSP, and therefore requires a rebuild — not merely a restart. That is
 * recorded in `.env.example` and the README.
 *
 * ## Where each host comes from
 *
 * **Cloudflare Web Analytics** (`CloudflareAnalytics.tsx`)
 * - `script-src https://static.cloudflareinsights.com` — the beacon script
 *   itself, `beacon.min.js`.
 * - `connect-src https://cloudflareinsights.com` — where the beacon reports
 *   to (`/cdn-cgi/rum`), via `fetch`/`sendBeacon`.
 *
 * **Vercel Web Analytics and Speed Insights** (`VercelAnalytics.tsx`)
 * - *Nothing.* Both scripts are served from the deployment's own origin
 *   (`/_vercel/insights/script.js`, `/_vercel/speed-insights/script.js`) and
 *   both report to same-origin endpoints. `'self'` already covers all four.
 *   This is the concrete benefit of Vercel's first-party proxying, and it is
 *   why enabling Vercel analytics needs no CSP change at all.
 *
 * **GA4** (`GoogleAnalytics.tsx`)
 * - `script-src https://www.googletagmanager.com` — `gtag/js`.
 * - `connect-src https://www.google-analytics.com` — the collect endpoint.
 * - `connect-src https://region1.google-analytics.com` — the regional collect
 *   endpoint the tag selects for EU traffic. Omitting it does not fail
 *   loudly; it silently drops those visitors' data.
 * - `connect-src https://www.googletagmanager.com` — the tag fetches its own
 *   configuration from the same host it loaded from.
 * - `img-src https://www.google-analytics.com` — the pixel transport the tag
 *   falls back to when `sendBeacon`/`fetch` is unavailable.
 *
 * Deliberately **not** present for GA4: `googleads.g.doubleclick.net`,
 * `www.google.com`, `www.google.<tld>`, `googleadservices.com`, and every
 * other advertising endpoint. Those are needed for Google Signals, remarketing,
 * and Ads conversion linking — all of which this integration switches off (see
 * `google-gtag.ts`). Their absence from the policy is a second, enforcing
 * layer over that configuration: if an advertising feature were ever switched
 * on by accident, the browser would block its requests.
 *
 * No `frame-src` entry is needed by any of the three: none of them frames
 * anything. `/studio` is unaffected — it has no CSP at all, deliberately, and
 * analytics does not run there.
 */
import type { AnalyticsConfig } from "./config";

export const CLOUDFLARE_SCRIPT_HOSTS = ["https://static.cloudflareinsights.com"] as const;
export const CLOUDFLARE_CONNECT_HOSTS = ["https://cloudflareinsights.com"] as const;

export const GOOGLE_SCRIPT_HOSTS = ["https://www.googletagmanager.com"] as const;
export const GOOGLE_CONNECT_HOSTS = [
  "https://www.google-analytics.com",
  "https://region1.google-analytics.com",
  "https://www.googletagmanager.com",
] as const;
export const GOOGLE_IMG_HOSTS = ["https://www.google-analytics.com"] as const;

/** Hosts that must never appear in this policy. Asserted by the CSP tests. */
export const FORBIDDEN_ADVERTISING_HOSTS = [
  "googleads.g.doubleclick.net",
  "doubleclick.net",
  "googleadservices.com",
  "google.com/ads",
  "googlesyndication.com",
] as const;

export interface AnalyticsCspHosts {
  scriptSrc: string[];
  connectSrc: string[];
  imgSrc: string[];
}

/** The additional CSP sources required by the providers this build enables. */
export function analyticsCspHosts(config: AnalyticsConfig): AnalyticsCspHosts {
  const scriptSrc: string[] = [];
  const connectSrc: string[] = [];
  const imgSrc: string[] = [];

  if (config.cloudflare.enabled) {
    scriptSrc.push(...CLOUDFLARE_SCRIPT_HOSTS);
    connectSrc.push(...CLOUDFLARE_CONNECT_HOSTS);
  }

  // Vercel needs nothing: same-origin scripts, same-origin beacons.

  if (config.google.enabled) {
    scriptSrc.push(...GOOGLE_SCRIPT_HOSTS);
    connectSrc.push(...GOOGLE_CONNECT_HOSTS);
    imgSrc.push(...GOOGLE_IMG_HOSTS);
  }

  return { scriptSrc, connectSrc, imgSrc };
}
