/**
 * Checkout redirect-URL construction.
 *
 * Canonical-origin resolution and same-origin checking are shared
 * infrastructure (`src/server/origin.ts`) — the contact form uses them too —
 * and are re-exported here so existing commerce imports and tests keep
 * working unchanged. The browser never supplies a redirect destination:
 * every Checkout success/cancel URL is built here from server configuration
 * only.
 */
export { getCanonicalOrigin, getAllowedOrigins, isAllowedOrigin } from "@/server/origin";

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

/**
 * Cancel URL for an individual-track Checkout. Distinct marker from the
 * full-album one so the album page can say which purchase was abandoned
 * rather than showing album copy to someone who was buying two tracks.
 *
 * The slug is the trusted one from the resolved selection, never a
 * browser-supplied redirect target.
 */
export function buildTrackCancelUrl(canonicalOrigin: string, trustedAlbumSlug: string): string {
  return `${canonicalOrigin}/albums/${encodeURIComponent(trustedAlbumSlug)}?checkout=tracks-cancelled`;
}
