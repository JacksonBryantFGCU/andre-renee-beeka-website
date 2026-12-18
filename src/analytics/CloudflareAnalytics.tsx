"use client";

/**
 * Cloudflare Web Analytics — the official beacon, and nothing else.
 *
 * This is the site's baseline traffic measurement: page views, visitors,
 * referrers, aggregate device/browser/country, and real-user Core Web Vitals.
 * It is free, it sets no cookie, it writes no storage, and it builds no
 * cross-site or per-visitor identifier — the beacon reports a page load, not a
 * person.
 *
 * Deliberately minimal:
 *
 * - **No custom events.** The event contract in `events.ts` does not dispatch
 *   to Cloudflare at all. Cloudflare's product is aggregate traffic; bending
 *   it into a behavioural event pipe would be using it for something it is not
 *   for.
 * - **No DNS proxying required.** The beacon is the JavaScript integration, so
 *   the site does not have to be behind Cloudflare's proxy to use it.
 * - **No credentials.** The site token is public by design — it identifies the
 *   Web Analytics site, grants nothing, and is not a Cloudflare API token or
 *   an R2 key. `isValidCloudflareTokenShape` rejects anything shaped like one.
 *
 * `defer` matches Cloudflare's published snippet. A script inserted into a
 * live document executes asynchronously regardless, so this cannot block
 * rendering, delay the LCP image, or interfere with Motion.
 */

export const CLOUDFLARE_BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

export function CloudflareAnalytics({ token }: { token: string }) {
  return (
    <script
      // The attribute Cloudflare's loader reads. `JSON.stringify` is the whole
      // payload: a token, and no other field.
      data-cf-beacon={JSON.stringify({ token })}
      defer
      src={CLOUDFLARE_BEACON_SRC}
    />
  );
}
