/**
 * Canonical-origin resolution and same-origin protection, shared by every
 * Route Handler that accepts a browser-submitted POST (`/api/checkout`,
 * `/api/download`, `/api/contact`).
 *
 * Pure, no I/O, no `server-only` guard — CLI diagnostics import it directly
 * (see the architecture note in `src/commerce/env.ts` for why that guard
 * cannot live on modules `sanity exec` scripts reach).
 *
 * `src/commerce/origin.ts` re-exports these so existing commerce imports and
 * tests keep working unchanged; it additionally owns the Checkout-specific
 * success/cancel URL builders, which are not shared.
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
  const configured = process.env.NEXT_PUBLIC_SITE_URL || null;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      return null;
    }
  }
  return isProductionEnvironment() ? null : "http://localhost:3000";
}

/** All origins a browser-submitted request may legitimately come from. */
export function getAllowedOrigins(): string[] {
  const origins = new Set<string>();
  const canonical = getCanonicalOrigin();
  if (canonical) origins.add(canonical);
  if (!isProductionEnvironment()) origins.add("http://localhost:3000");
  return Array.from(origins);
}

/** Whether a request's `Origin` header is one this server accepts. A missing header is rejected. */
export function isAllowedOrigin(originHeader: string | null): boolean {
  if (!originHeader) return false;
  return getAllowedOrigins().includes(originHeader);
}
