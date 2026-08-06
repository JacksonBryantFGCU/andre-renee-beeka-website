import { maskIdentifier } from "./validation";

/**
 * Sanitized, structured logging for the three commerce Route Handlers
 * (`/api/checkout`, `/api/stripe/webhook`, `/api/download`).
 *
 * Every field accepted here is safe to print by construction — there is no
 * field for a secret, a signature, a Checkout URL, a presigned URL, a full
 * email address, an R2 object key, or a raw Stripe object. Session and event
 * IDs are masked automatically. Production logs are a single concise line;
 * development logs are the same fields, easier to scan.
 */

export interface CommerceLogFields {
  /** Correlates every log line emitted while handling one request. */
  requestId: string;
  /** e.g. "checkout.create", "webhook.verify", "download.authorize". */
  op: string;
  /** Safe, coarse outcome — e.g. "ok", "denied", "invalidSignature". */
  outcome: string;
  /** HTTP status ultimately returned, when known at log time. */
  status?: number;
  /** Full Session ID is never logged — only masked via `maskIdentifier`. */
  sessionId?: string;
  /** Full Stripe Event ID is never logged — only masked via `maskIdentifier`. */
  eventId?: string;
  /** Album/format slugs are not sensitive — they're already public URL segments. */
  albumSlug?: string;
  formatId?: string;
  /** A sanitized failure category/reason string, never a raw error message. */
  failureCategory?: string;
  durationMs?: number;
}

/** `crypto.randomUUID()` is available in both the Node and Edge runtimes Next.js targets. */
export function generateRequestId(): string {
  return globalThis.crypto.randomUUID();
}

function buildLogLine(fields: CommerceLogFields): string {
  const parts = [`op=${fields.op}`, `outcome=${fields.outcome}`, `reqId=${fields.requestId}`];

  if (fields.status !== undefined) parts.push(`status=${fields.status}`);
  if (fields.sessionId) parts.push(`session=${maskIdentifier(fields.sessionId)}`);
  if (fields.eventId) parts.push(`event=${maskIdentifier(fields.eventId)}`);
  if (fields.albumSlug) parts.push(`album=${fields.albumSlug}`);
  if (fields.formatId) parts.push(`format=${fields.formatId}`);
  if (fields.failureCategory) parts.push(`failure=${fields.failureCategory}`);
  if (fields.durationMs !== undefined) parts.push(`durationMs=${fields.durationMs}`);

  return parts.join(" ");
}

/**
 * Logs one sanitized commerce event line. Safe to call in every environment
 * — production gets the same concise line (structured logs are expected to
 * be aggregated by the hosting platform, not filtered by NODE_ENV), while
 * local development just sees it printed with a recognizable prefix.
 */
export function logCommerceEvent(fields: CommerceLogFields): void {
  const line = buildLogLine(fields);
  console.log(process.env.NODE_ENV === "production" ? `[commerce] ${line}` : `[commerce:dev] ${line}`);
}
