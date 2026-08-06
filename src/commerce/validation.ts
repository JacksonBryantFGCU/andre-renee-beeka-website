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

/**
 * Bounds for a presigned-URL expiration, in seconds. R2/S3 itself allows
 * 1 second to 7 days; this application imposes a much stricter policy so a
 * generated link is only ever short-lived. Centralized here so every caller
 * (readiness, delivery, diagnostics) enforces the same limits.
 */
export const PRESIGN_EXPIRATION_BOUNDS = { minSeconds: 60, maxSeconds: 900 } as const;

/**
 * A generous ceiling on a digital-download object's size, used only to
 * reject an implausibly large object as a probable misconfiguration (e.g.
 * an object key accidentally pointing at the wrong file). Not a real-world
 * album-size expectation — a multi-format lossless box set could plausibly
 * approach it — just a sanity backstop, not a precise validation.
 */
export const MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GiB

/** Applied when no expiration is requested, or the request is missing/invalid. */
export const DEFAULT_PRESIGN_EXPIRATION_SECONDS = 300;

export function isValidPresignExpiration(seconds: number): boolean {
  return (
    Number.isInteger(seconds) &&
    seconds >= PRESIGN_EXPIRATION_BOUNDS.minSeconds &&
    seconds <= PRESIGN_EXPIRATION_BOUNDS.maxSeconds
  );
}

/**
 * Resolves a requested expiration to one that satisfies
 * `PRESIGN_EXPIRATION_BOUNDS`: out-of-range numeric requests are clamped to
 * the nearest bound, and a missing/non-finite/non-integer request falls back
 * to `DEFAULT_PRESIGN_EXPIRATION_SECONDS`. Always returns a valid value —
 * never throws, never returns something `isValidPresignExpiration` would reject.
 *
 * A presigned URL can be reused by anyone holding it until it expires — this
 * is not a one-time-download mechanism, and shortening the expiration does
 * not stop someone from copying the file once they've downloaded it.
 */
export function resolvePresignExpiration(requestedSeconds: number | null | undefined): number {
  if (typeof requestedSeconds !== "number" || !Number.isFinite(requestedSeconds)) {
    return DEFAULT_PRESIGN_EXPIRATION_SECONDS;
  }
  const rounded = Math.round(requestedSeconds);
  return Math.min(Math.max(rounded, PRESIGN_EXPIRATION_BOUNDS.minSeconds), PRESIGN_EXPIRATION_BOUNDS.maxSeconds);
}

/**
 * Strict allow-list charset for a customer-facing download filename: ASCII
 * letters, digits, space, dot, underscore, hyphen, and parentheses, must
 * start with a letter or digit. Deliberately conservative — this is what
 * makes `buildContentDisposition` safe without needing to escape anything:
 * quotes, backslashes, CR/LF, and all other control characters are simply
 * outside the allowed charset, not escaped.
 */
const SAFE_FILENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,254}$/;

export function isSafeDownloadFilename(value: string | null | undefined): value is string {
  return typeof value === "string" && SAFE_FILENAME_PATTERN.test(value);
}

const CONTENT_TYPE_EXTENSIONS: Record<string, readonly string[]> = {
  "application/zip": [".zip"],
  "application/x-zip-compressed": [".zip"],
  "audio/flac": [".flac"],
  "audio/wav": [".wav"],
  "audio/mpeg": [".mp3"],
};

/** Whether `filename`'s extension is one this `contentType` is expected to use. */
export function isExpectedExtensionForContentType(filename: string, contentType: string): boolean {
  const extensions = CONTENT_TYPE_EXTENSIONS[contentType.toLowerCase()];
  if (!extensions) return false;
  const lower = filename.toLowerCase();
  return extensions.some((ext) => lower.endsWith(ext));
}

/**
 * Builds a safe `Content-Disposition: attachment` header value for a
 * validated filename. Only ever called after `isSafeDownloadFilename` and
 * `isExpectedExtensionForContentType` both pass — the allow-list charset
 * means no character in `filename` can break out of the quoted string or
 * inject a header/line break, so no further escaping is needed or attempted.
 */
export function buildContentDisposition(filename: string): string {
  return `attachment; filename="${filename}"`;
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

const STRIPE_WEBHOOK_SECRET_PATTERN = /^whsec_[A-Za-z0-9]+$/;

/** Shape check for a Stripe webhook signing secret (`whsec_...`). Never logs the value. */
export function isValidWebhookSecretShape(value: string | null | undefined): value is string {
  return typeof value === "string" && STRIPE_WEBHOOK_SECRET_PATTERN.test(value);
}

/**
 * Masks an opaque identifier (a Checkout Session ID, a Stripe event ID) for
 * safe development logging — keeps enough of the prefix/suffix to correlate
 * log lines with the Stripe Dashboard without printing the full value.
 */
export function maskIdentifier(value: string): string {
  if (value.length <= 8) return "…";
  return `${value.slice(0, 7)}…${value.slice(-4)}`;
}
