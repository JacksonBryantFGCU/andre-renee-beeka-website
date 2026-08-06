import { getSiteUrl } from "./env";

/**
 * Canonical-origin resolution and same-origin protection for Checkout.
 *
 * Pure, no I/O. The browser never supplies a redirect destination — every
 * Checkout success/cancel URL is built here from server configuration only.
 */

function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * The site's canonical origin (scheme + host, no trailing slash), derived
 * from `NEXT_PUBLIC_SITE_URL`. Falls back to `http://localhost:3000` outside
 * production when unset. Returns `null` in production with no configured
 * site URL — callers must fail closed (503) rather than guess an origin.
 */
export function getCanonicalOrigin(): string | null {
  const configured = getSiteUrl();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      return null;
    }
  }
  return isProductionEnvironment() ? null : "http://localhost:3000";
}

/** All origins Checkout requests may be submitted from. */
export function getAllowedOrigins(): string[] {
  const origins = new Set<string>();
  const canonical = getCanonicalOrigin();
  if (canonical) origins.add(canonical);
  if (!isProductionEnvironment()) origins.add("http://localhost:3000");
  return Array.from(origins);
}

/** Whether a request's `Origin` header is one this server accepts for Checkout. */
export function isAllowedOrigin(originHeader: string | null): boolean {
  if (!originHeader) return false;
  return getAllowedOrigins().includes(originHeader);
}

/**
 * Fixed Stripe-hosted success URL, built from the canonical origin only.
 * `{CHECKOUT_SESSION_ID}` is Stripe's own template token — Stripe substitutes
 * it when the customer is redirected, this code must never pre-substitute it.
 */
export function buildSuccessUrl(canonicalOrigin: string): string {
  return `${canonicalOrigin}/purchase/success?session_id={CHECKOUT_SESSION_ID}`;
}

/**
 * Cancel URL, built from the canonical origin and a trusted (already
 * lookup-verified) album slug — never from browser-supplied redirect input.
 */
export function buildCancelUrl(canonicalOrigin: string, trustedAlbumSlug: string): string {
  return `${canonicalOrigin}/albums/${encodeURIComponent(trustedAlbumSlug)}?checkout=cancelled`;
}
