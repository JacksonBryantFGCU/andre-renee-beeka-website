import { maskEmail } from "./validation";

/**
 * Sanitized, structured logging for `POST /api/contact`.
 *
 * Every field accepted here is safe to print by construction. There is
 * deliberately no field for the visitor's name, their message, the raw
 * request body, the API key, the configured recipient, or a provider
 * response — those cannot be logged because there is nowhere to put them.
 * The one identifying field, `email`, is masked to `a…e@example.com` before
 * it reaches the output, and is included only where correlating repeated
 * submissions is genuinely useful.
 */

export interface ContactLogFields {
  /** Correlates every log line emitted while handling one request. */
  requestId: string;
  /** e.g. "contact.submit". */
  op: string;
  /** Safe, coarse outcome — e.g. "ok", "invalidRequest", "rateLimited". */
  outcome: string;
  /** HTTP status ultimately returned, when known at log time. */
  status?: number;
  /** Application-controlled enum value — not visitor free text. */
  inquiryType?: string;
  /** A sanitized failure category, never a raw error message. */
  failureCategory?: string;
  /** Names of fields that failed validation — never their values. */
  invalidFields?: string[];
  /** Masked before printing; a full address is never logged. */
  email?: string;
  durationMs?: number;
}

/** `crypto.randomUUID()` is available in both the Node and Edge runtimes Next.js targets. */
export function generateRequestId(): string {
  return globalThis.crypto.randomUUID();
}

function buildLogLine(fields: ContactLogFields): string {
  const parts = [`op=${fields.op}`, `outcome=${fields.outcome}`, `reqId=${fields.requestId}`];

  if (fields.status !== undefined) parts.push(`status=${fields.status}`);
  if (fields.inquiryType) parts.push(`inquiry=${fields.inquiryType}`);
  if (fields.failureCategory) parts.push(`failure=${fields.failureCategory}`);
  if (fields.invalidFields?.length) parts.push(`fields=${fields.invalidFields.join(",")}`);
  if (fields.email) parts.push(`email=${maskEmail(fields.email)}`);
  if (fields.durationMs !== undefined) parts.push(`durationMs=${fields.durationMs}`);

  return parts.join(" ");
}

/** Logs one sanitized contact event line. Safe to call in every environment. */
export function logContactEvent(fields: ContactLogFields): void {
  const line = buildLogLine(fields);
  console.log(process.env.NODE_ENV === "production" ? `[contact] ${line}` : `[contact:dev] ${line}`);
}
