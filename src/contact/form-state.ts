import {
  MESSAGE_MAX_LENGTH,
  MESSAGE_MIN_LENGTH,
  MIN_FORM_COMPLETION_MS,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from "./contact-request";
import { isContactInquiryTypeId, type ContactInquiryTypeId } from "./inquiry-types";
import { isValidEmailAddress } from "./validation";

/**
 * Pure submission logic for the contact form.
 *
 * Kept out of the component so it can be tested directly (the test runner is
 * node-only, with no DOM) and so the rules the browser applies are visibly
 * the same rules the server applies — this module and
 * `./contact-request.ts` share the same length constants and email check.
 *
 * Client-side validation here is a courtesy that avoids a round trip. It is
 * never the security boundary: the server re-validates everything, and a
 * request that skips this code entirely is rejected there.
 *
 * Safe to import from a Client Component — no configuration, no secrets, no
 * server modules.
 */

export type ContactFieldName = "name" | "email" | "message" | "consent";

export type ContactFieldErrors = Partial<Record<ContactFieldName, string>>;

export interface ContactFormValues {
  name: string;
  email: string;
  inquiryType: string;
  message: string;
  consent: boolean;
}

/**
 * The outcome the UI renders. Every failure is distinguishable, because the
 * honest thing to say differs: a rejected message, a temporarily unavailable
 * one, and one the recipient never received are not the same event.
 */
export type ContactSubmissionOutcome =
  | { status: "success" }
  | { status: "error"; code: ContactErrorCode; fields?: ContactFieldName[] };

export type ContactErrorCode =
  /** The server rejected the form contents. */
  | "validation"
  /** Too many submissions from this client in the current window. */
  | "rateLimited"
  /** Email delivery is not configured on the server. Nothing was sent. */
  | "deliveryUnavailable"
  /** The provider was reached but the message was not delivered. */
  | "deliveryFailed"
  /** The request never reached the server (offline, DNS, aborted). */
  | "network"
  /** Anything else, including a rejected origin. */
  | "unexpected";

export function validateContactFormValues(values: ContactFormValues): ContactFieldErrors {
  const errors: ContactFieldErrors = {};

  const name = values.name.trim();
  if (name.length === 0) {
    errors.name = "Enter your name.";
  } else if (name.length < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH) {
    errors.name = `Your name must be between ${NAME_MIN_LENGTH} and ${NAME_MAX_LENGTH} characters.`;
  }

  const email = values.email.trim();
  if (email.length === 0) {
    errors.email = "Enter your email address.";
  } else if (!isValidEmailAddress(email)) {
    errors.email = "Enter a valid email address.";
  }

  const message = values.message.trim();
  if (message.length === 0) {
    errors.message = "Enter a message.";
  } else if (message.length < MESSAGE_MIN_LENGTH) {
    errors.message = `Your message must be at least ${MESSAGE_MIN_LENGTH} characters.`;
  } else if (message.length > MESSAGE_MAX_LENGTH) {
    errors.message = `Your message must be ${MESSAGE_MAX_LENGTH} characters or fewer.`;
  }

  if (!values.consent) {
    errors.consent = "Tick the box so Andre and Renee can reply.";
  }

  return errors;
}

/** Falls back to the default rather than sending an id the server would reject. */
export function resolveInquiryType(value: string, fallback: ContactInquiryTypeId): ContactInquiryTypeId {
  return isContactInquiryTypeId(value) ? value : fallback;
}

const SERVER_FIELDS: ContactFieldName[] = ["name", "email", "message", "consent"];

/**
 * Maps a `POST /api/contact` response to what the UI should say. A response
 * body that is missing, malformed, or carries an unrecognized code is
 * treated as `unexpected` — never as success. Only an explicit 200 counts as
 * delivered.
 */
export function mapSubmissionResponse(status: number, payload: unknown): ContactSubmissionOutcome {
  const body = (payload ?? {}) as { error?: unknown; fields?: unknown; ok?: unknown };

  if (status === 200 && body.ok === true) return { status: "success" };

  if (status === 400 && body.error === "invalidRequest") {
    const fields = Array.isArray(body.fields)
      ? body.fields.filter((field): field is ContactFieldName =>
          SERVER_FIELDS.includes(field as ContactFieldName),
        )
      : [];
    return { status: "error", code: "validation", fields };
  }

  if (status === 429) return { status: "error", code: "rateLimited" };
  if (status === 503) return { status: "error", code: "deliveryUnavailable" };
  if (status === 502) return { status: "error", code: "deliveryFailed" };

  return { status: "error", code: "unexpected" };
}

/** Whether the entered values should be kept so the visitor can retry. */
export function shouldRetainValues(outcome: ContactSubmissionOutcome): boolean {
  return outcome.status !== "success";
}

/**
 * Whether a successful submission should be counted as a real contact
 * conversion by analytics.
 *
 * `POST /api/contact` answers `200 {ok:true}` to a honeypot hit and to an
 * implausibly fast submission, deliberately: telling a bot which control
 * caught it is free tuning information for whoever wrote it. That response is
 * indistinguishable from a real delivery, so the browser cannot learn the
 * difference from the server — and must not be given a way to, because any
 * difference the browser can observe is one the bot can observe too.
 *
 * The answer is to apply the *same two rules* locally, against values the
 * browser already has. A real visitor never trips either. A bot gets the exact
 * same 200 and the exact same UI, and is simply not counted.
 *
 * This changes no contact semantics: it decides only whether an analytics
 * event is emitted, and it runs after the request has already completed.
 */
export function isCountableContactConversion(input: {
  /** The honeypot field's submitted value. Non-empty means a bot filled it in. */
  companyWebsite: string;
  /** When the form became interactive, or `null` when that was never recorded. */
  formStartedAt: number | null;
  now?: number;
}): boolean {
  if (input.companyWebsite.trim().length > 0) return false;

  if (input.formStartedAt !== null) {
    const elapsed = (input.now ?? Date.now()) - input.formStartedAt;
    // A negative elapsed time means a clock adjustment, not a bot — matching
    // `isSubmittedTooQuickly`, which also declines to judge that case.
    if (elapsed >= 0 && elapsed < MIN_FORM_COMPLETION_MS) return false;
  }

  return true;
}
