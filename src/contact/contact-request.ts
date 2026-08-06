import { z } from "zod";

import { CONTACT_INQUIRY_TYPE_IDS } from "./inquiry-types";
import { isValidEmailAddress, MAX_EMAIL_LENGTH } from "./validation";

/**
 * Strict shape for the browser-supplied `POST /api/contact` body.
 *
 * This is the ONLY input the browser is trusted to provide. Everything that
 * determines where the message goes — destination address, sender address,
 * subject, Reply-To construction — is resolved server-side from
 * configuration. `.strict()` rejects any additional property outright rather
 * than silently ignoring it, so an attempt to smuggle in `to`, `from`,
 * `replyTo`, `subject`, `html`, `attachments`, or a redirect URL fails
 * validation instead of being quietly dropped.
 */

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const MESSAGE_MIN_LENGTH = 10;
export const MESSAGE_MAX_LENGTH = 5000;

/**
 * Minimum plausible time between the form rendering and its submission. A
 * human reading labels and typing a real message takes far longer; scripted
 * posts are typically instant. Deliberately lenient — this must never block
 * someone pasting a prepared message, and a missing or implausible
 * client-supplied timestamp is simply ignored rather than treated as spam.
 */
export const MIN_FORM_COMPLETION_MS = 3000;

/**
 * Normalizes a single-line field: trims, and collapses internal whitespace
 * runs (including any stray CR/LF, which must never reach an email header).
 */
export function normalizeSingleLine(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Normalizes the message body: converts CRLF/CR to LF, trims trailing
 * spaces on each line, collapses runs of three or more blank lines to two,
 * and trims the whole. The visitor's words, punctuation, and paragraph
 * breaks are otherwise preserved exactly — this is formatting cleanup, not
 * rewriting.
 */
export function normalizeMessage(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const contactRequestSchema = z
  .object({
    name: z.string().max(NAME_MAX_LENGTH * 2).transform(normalizeSingleLine).pipe(
      z.string().min(NAME_MIN_LENGTH).max(NAME_MAX_LENGTH),
    ),
    email: z
      .string()
      .max(MAX_EMAIL_LENGTH * 2)
      .transform((value) => value.trim())
      .refine(isValidEmailAddress, { message: "invalidEmail" }),
    inquiryType: z.enum(CONTACT_INQUIRY_TYPE_IDS),
    message: z.string().max(MESSAGE_MAX_LENGTH * 2).transform(normalizeMessage).pipe(
      z.string().min(MESSAGE_MIN_LENGTH).max(MESSAGE_MAX_LENGTH),
    ),
    /** The visitor confirms their details may be used to reply. Must be true. */
    consent: z.literal(true),
    /**
     * Honeypot. Named to look like a field a naive bot would fill in, and
     * hidden from real users (see ContactForm). Must arrive empty; the
     * schema accepts only an absent or empty value, and the route treats a
     * populated one as spam without saying so.
     */
    companyWebsite: z.string().max(200).optional(),
    /** Epoch milliseconds captured when the form mounted. Advisory only. */
    formStartedAt: z.number().int().positive().optional(),
  })
  .strict();

export type ContactRequestBody = z.infer<typeof contactRequestSchema>;

export type ContactRequestValidationResult =
  | { ok: true; data: ContactRequestBody }
  | { ok: false; reason: "invalidShape"; fields: string[] };

/** Parses and strictly validates an already-decoded JSON value. Never throws. */
export function validateContactRequestBody(value: unknown): ContactRequestValidationResult {
  const result = contactRequestSchema.safeParse(value);
  if (!result.success) {
    // Field *names* only — never the submitted values — so the response and
    // any log line stay free of visitor content.
    const fields = Array.from(
      new Set(result.error.issues.map((issue) => String(issue.path[0] ?? "body"))),
    );
    return { ok: false, reason: "invalidShape", fields };
  }
  return { ok: true, data: result.data };
}

/** Whether the honeypot was filled in — i.e. this is almost certainly a bot. */
export function isHoneypotTriggered(body: ContactRequestBody): boolean {
  return typeof body.companyWebsite === "string" && body.companyWebsite.trim().length > 0;
}

/**
 * Whether the form was submitted implausibly fast. A missing timestamp, or
 * one in the future / absurdly far in the past, returns `false`: the check
 * only ever fires on a clearly-too-quick submission, never on a doubtful one.
 */
export function isSubmittedTooQuickly(body: ContactRequestBody, now: number = Date.now()): boolean {
  if (typeof body.formStartedAt !== "number") return false;
  const elapsed = now - body.formStartedAt;
  if (elapsed < 0) return false;
  return elapsed < MIN_FORM_COMPLETION_MS;
}
