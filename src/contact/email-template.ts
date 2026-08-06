import { getInquiryTypeLabel, type ContactInquiryTypeId } from "./inquiry-types";

/**
 * Composition of the notification email Andre and Renee receive.
 *
 * Pure: no configuration, no I/O, no provider types. Every piece of visitor
 * input is treated as untrusted text — escaped for the HTML part, and used
 * only in the *body* of both parts, never as a header. The subject is built
 * from the server's own inquiry-type label, not from anything the visitor
 * typed.
 *
 * Deliberately absent from the message: IP address, user agent, cookies,
 * Stripe or R2 details, and any provider internals. The only identifier
 * included is this request's own correlation id, which is meaningless
 * outside the server logs it matches.
 */

export interface ContactEmailInput {
  name: string;
  email: string;
  inquiryType: ContactInquiryTypeId;
  message: string;
  submittedAt: Date;
  /** Correlation id — matches the sanitized server log line for this request. */
  requestId: string;
}

export interface ComposedContactEmail {
  subject: string;
  text: string;
  html: string;
}

const SUBJECT_PREFIX = "Beeka website inquiry";

/** Escapes the five characters that carry meaning in HTML text and attribute contexts. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders an already-escaped message body as HTML paragraphs, preserving
 * the visitor's line and paragraph breaks. Escaping happens first, so no
 * markup the visitor typed can survive into the rendered email.
 */
function messageToHtmlParagraphs(message: string): string {
  return message
    .split(/\n{2,}/)
    .map((paragraph) => `<p style="margin:0 0 14px;">${escapeHtml(paragraph).replace(/\n/g, "<br />")}</p>`)
    .join("\n");
}

/** ISO-8601 UTC, unambiguous in any inbox regardless of the reader's locale. */
function formatSubmittedAt(date: Date): string {
  return `${date.toISOString().replace(/\.\d{3}Z$/, "Z")} (UTC)`;
}

export function buildContactEmailSubject(inquiryType: ContactInquiryTypeId): string {
  return `${SUBJECT_PREFIX} — ${getInquiryTypeLabel(inquiryType)}`;
}

export function composeContactEmail(input: ContactEmailInput): ComposedContactEmail {
  const label = getInquiryTypeLabel(input.inquiryType);
  const submittedAt = formatSubmittedAt(input.submittedAt);

  const text = [
    `${SUBJECT_PREFIX} — ${label}`,
    "",
    `From: ${input.name}`,
    `Email: ${input.email}`,
    `Inquiry type: ${label}`,
    `Submitted: ${submittedAt}`,
    `Reference: ${input.requestId}`,
    "",
    "Message:",
    "",
    input.message,
    "",
    "—",
    "Sent from the contact form on the Andre & Renee Beeka website.",
    "Replying to this email replies directly to the sender.",
  ].join("\n");

  const html = [
    '<div style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#1a1a1a;">',
    `<h1 style="font-size:18px;margin:0 0 18px;">${escapeHtml(SUBJECT_PREFIX)} — ${escapeHtml(label)}</h1>`,
    '<table cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse;">',
    row("From", input.name),
    row("Email", input.email),
    row("Inquiry type", label),
    row("Submitted", submittedAt),
    row("Reference", input.requestId),
    "</table>",
    '<div style="border-top:1px solid #d8d2c6;padding-top:18px;">',
    messageToHtmlParagraphs(input.message),
    "</div>",
    '<p style="margin:24px 0 0;font-size:13px;color:#6b6b6b;">',
    "Sent from the contact form on the Andre &amp; Renee Beeka website.<br />",
    "Replying to this email replies directly to the sender.",
    "</p>",
    "</div>",
  ].join("\n");

  return { subject: buildContactEmailSubject(input.inquiryType), text, html };
}

function row(label: string, value: string): string {
  return (
    '<tr><th align="left" style="padding:2px 16px 2px 0;font-weight:normal;color:#6b6b6b;">' +
    `${escapeHtml(label)}</th><td style="padding:2px 0;">${escapeHtml(value)}</td></tr>`
  );
}
