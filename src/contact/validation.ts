/**
 * Pure validation and masking helpers for contact-form delivery.
 *
 * Shape checks only — nothing here makes a network call or proves an address
 * can receive mail. Shared by the request schema, the environment readers,
 * the Route Handler, and the diagnostic script so all four agree on what a
 * usable address looks like.
 */

/**
 * Deliberately conservative single-address shape: one `@`, no whitespace, a
 * dotted domain. It is not a full RFC 5322 parser — it exists to reject
 * obvious junk and, critically, anything that could be smuggled into an
 * email header. The real proof an address works is a delivered reply.
 */
const EMAIL_PATTERN = /^[^\s@,;:<>"'\\]+@[^\s@,;:<>"'\\]+\.[A-Za-z]{2,}$/;

/** Generous upper bound; the practical maximum for an address is 254 characters. */
export const MAX_EMAIL_LENGTH = 254;

/**
 * Characters that must never appear in any value that reaches an email
 * header (From, To, Reply-To, Subject). CR/LF enable header injection —
 * splitting one header into several, or appending extra recipients — and
 * the C0 control range has no legitimate use in these fields.
 */
const HEADER_UNSAFE_PATTERN = /[\r\n\u0000-\u001f\u007f]/;

/** Whether a value is safe to place in an email header. Rejects CR/LF and control characters. */
export function isHeaderSafe(value: string): boolean {
  return !HEADER_UNSAFE_PATTERN.test(value);
}

/** Whether a value looks like a single, header-safe email address. */
export function isValidEmailAddress(value: string | null | undefined): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_EMAIL_LENGTH) return false;
  if (!isHeaderSafe(value)) return false;
  return EMAIL_PATTERN.test(value);
}

/**
 * Shape check for a Resend API key (`re_...`). Never logs or returns the
 * value — a `false` here means "this cannot possibly be a key", not "this
 * key is invalid", which only Resend can decide.
 */
const RESEND_API_KEY_PATTERN = /^re_[A-Za-z0-9_-]{10,}$/;

export function isValidResendApiKeyShape(value: string | null | undefined): value is string {
  return typeof value === "string" && RESEND_API_KEY_PATTERN.test(value);
}

/**
 * Masks an email address for logging: `alice@example.com` -> `a…e@example.com`.
 * The local part is reduced to its first and last character so two log lines
 * from the same sender can be correlated without the address being readable.
 * A full address is never logged anywhere in this application.
 */
export function maskEmail(value: string): string {
  const at = value.lastIndexOf("@");
  if (at <= 0) return "…";
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const maskedLocal = local.length <= 2 ? "…" : `${local[0]}…${local[local.length - 1]}`;
  return `${maskedLocal}@${domain}`;
}

/**
 * A display name safe to place inside a `Name <address>` header: no
 * CR/LF/control characters, no quotes or angle brackets that could terminate
 * the display-name token, bounded length.
 */
export function isSafeDisplayName(value: string | null | undefined): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 78) return false;
  if (!isHeaderSafe(value)) return false;
  return !/["<>\\]/.test(value);
}

/**
 * Builds a `From`/`Reply-To` header value. Only ever called with values that
 * have already passed `isValidEmailAddress` / `isSafeDisplayName`, so no
 * character able to break out of the quoted display name can reach it — the
 * allow-listing above is what makes this safe without escaping.
 */
export function formatAddress(email: string, displayName?: string | null): string {
  if (displayName && isSafeDisplayName(displayName)) {
    return `"${displayName}" <${email}>`;
  }
  return email;
}
