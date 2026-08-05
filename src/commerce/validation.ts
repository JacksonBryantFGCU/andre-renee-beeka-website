/**
 * Pure validation helpers for digital-commerce configuration shapes.
 *
 * These check *shape only* — they never make a network call and never
 * confirm that a Stripe Price or R2 object actually exists. Shared by the
 * readiness resolver (Sanity data) and the diagnostics script.
 */

const STRIPE_PRICE_ID_PATTERN = /^price_[A-Za-z0-9]+$/;
const STRIPE_PRODUCT_ID_PATTERN = /^prod_[A-Za-z0-9]+$/;

/** Currency codes this foundation has been exercised with. Not an exhaustive ISO 4217 list. */
const SUPPORTED_CURRENCIES = new Set(["usd"]);

export function isValidStripePriceId(value: string | null | undefined): value is string {
  return typeof value === "string" && STRIPE_PRICE_ID_PATTERN.test(value);
}

export function isValidStripeProductId(value: string | null | undefined): value is string {
  return typeof value === "string" && STRIPE_PRODUCT_ID_PATTERN.test(value);
}

export function isValidUnitAmount(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function isValidCurrency(value: string | null | undefined): value is string {
  return typeof value === "string" && SUPPORTED_CURRENCIES.has(value.toLowerCase());
}

/**
 * R2 object-key shape check: a private, non-rooted, non-traversing relative
 * key (e.g. "albums/the-long-room/the-long-room-test-download.zip"). Never
 * accepts an absolute URL, a leading slash, or a `..` path segment.
 */
export function isValidObjectKey(value: string | null | undefined): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 1024) return false;
  if (value.startsWith("/")) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return false;
  if (value.split("/").some((segment) => segment === "." || segment === "..")) return false;
  return /^[A-Za-z0-9!_.*'()/-]+$/.test(value);
}

export function isValidDownloadFilename(value: string | null | undefined): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 255) return false;
  if (value.includes("/") || value.includes("\\")) return false;
  return /^[^\x00-\x1f]+$/.test(value);
}

const ALLOWED_CONTENT_TYPES = new Set([
  "application/zip",
  "application/x-zip-compressed",
  "audio/flac",
  "audio/wav",
  "audio/mpeg",
]);

export function isValidContentType(value: string | null | undefined): value is string {
  return typeof value === "string" && ALLOWED_CONTENT_TYPES.has(value.toLowerCase());
}

/** Bounds for a future presigned-URL expiration, in seconds. Enforced here so no caller can request an unbounded link. */
export const PRESIGN_EXPIRATION_BOUNDS = { minSeconds: 60, maxSeconds: 900 } as const;

export function isValidPresignExpiration(seconds: number): boolean {
  return (
    Number.isInteger(seconds) &&
    seconds >= PRESIGN_EXPIRATION_BOUNDS.minSeconds &&
    seconds <= PRESIGN_EXPIRATION_BOUNDS.maxSeconds
  );
}

/**
 * Masks a private object key for safe logging, e.g.
 * "albums/the-long-room/the-long-room-test-download.zip" ->
 * "albums/…/the-long-room-test-download.zip".
 */
export function maskObjectKey(key: string): string {
  const segments = key.split("/");
  if (segments.length <= 2) return key;
  return [segments[0], "…", segments[segments.length - 1]].join("/");
}
