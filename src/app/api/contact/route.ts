import { NextResponse, type NextRequest } from "next/server";

import {
  isHoneypotTriggered,
  isSubmittedTooQuickly,
  validateContactRequestBody,
} from "@/contact/contact-request";
import { composeContactEmail } from "@/contact/email-template";
import { generateRequestId, logContactEvent } from "@/contact/log";
import {
  CONTACT_RATE_LIMIT,
  CONTACT_RATE_LIMIT_SCOPE,
  MAX_CONTACT_BODY_BYTES,
} from "@/contact/rate-limit";
import { sendContactEmail } from "@/contact/send";
import { isAllowedOrigin } from "@/server/origin";
import { checkRateLimit, getClientIdentifier } from "@/server/rate-limit";
import { isContentLengthTooLarge } from "@/server/request-limits";

/**
 * Delivers a contact-form message to the site's fixed, server-configured
 * recipient.
 *
 * The browser supplies only the visitor's own details and message (see
 * `src/contact/contact-request.ts`). The destination address, the sender
 * address, the subject, and the credentials are resolved server-side and
 * cannot be influenced by the request — an attempt to include them fails
 * `.strict()` validation.
 *
 * The response body is a coarse machine-readable code and nothing else: no
 * provider name, no provider error, no configuration detail. When delivery
 * is unconfigured or the provider refuses the message, this route says so
 * honestly (503/502) rather than reporting a success the recipient never
 * received.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

const OP = "contact.submit";

function jsonError(
  requestId: string,
  outcome: string,
  status: number,
  body: Record<string, unknown>,
  extra?: { invalidFields?: string[]; failureCategory?: string },
) {
  logContactEvent({ requestId, op: OP, outcome, status, ...extra });
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const startedAt = Date.now();

  if (isContentLengthTooLarge(request, MAX_CONTACT_BODY_BYTES)) {
    return jsonError(requestId, "bodyTooLarge", 413, { error: "bodyTooLarge" });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError(requestId, "invalidContentType", 400, { error: "invalidContentType" });
  }

  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return jsonError(requestId, "invalidOrigin", 403, { error: "invalidOrigin" });
  }

  const clientKey = getClientIdentifier(request, CONTACT_RATE_LIMIT_SCOPE);
  const rateLimit = checkRateLimit(clientKey, CONTACT_RATE_LIMIT);
  if (!rateLimit.allowed) {
    logContactEvent({ requestId, op: OP, outcome: "rateLimited", status: 429 });
    return NextResponse.json(
      { error: "rateLimited", retryAfterSeconds: rateLimit.retryAfterSeconds },
      {
        status: 429,
        headers: { ...NO_STORE_HEADERS, "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(requestId, "invalidJson", 400, { error: "invalidJson" });
  }

  const validation = validateContactRequestBody(rawBody);
  if (!validation.ok) {
    return jsonError(
      requestId,
      "invalidRequest",
      400,
      { error: "invalidRequest", fields: validation.fields },
      { invalidFields: validation.fields },
    );
  }

  const body = validation.data;

  // Spam checks. Both answer 200 with the ordinary success body: telling a
  // bot which control caught it is free tuning information for whoever wrote
  // it. Nothing is sent, and the log line records what actually happened.
  if (isHoneypotTriggered(body)) {
    logContactEvent({ requestId, op: OP, outcome: "spamHoneypot", status: 200 });
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  }

  if (isSubmittedTooQuickly(body)) {
    logContactEvent({ requestId, op: OP, outcome: "spamTooFast", status: 200 });
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  }

  const email = composeContactEmail({
    name: body.name,
    email: body.email,
    inquiryType: body.inquiryType,
    message: body.message,
    submittedAt: new Date(),
    requestId,
  });

  const sent = await sendContactEmail(email, body.email);
  const durationMs = Date.now() - startedAt;

  if (!sent.ok) {
    if (sent.failure === "unconfigured") {
      return jsonError(
        requestId,
        "deliveryUnconfigured",
        503,
        { error: "deliveryUnavailable" },
        { failureCategory: "unconfigured" },
      );
    }
    return jsonError(
      requestId,
      "deliveryFailed",
      502,
      { error: "deliveryFailed" },
      { failureCategory: sent.failure },
    );
  }

  logContactEvent({
    requestId,
    op: OP,
    outcome: "sent",
    status: 200,
    inquiryType: body.inquiryType,
    email: body.email,
    durationMs,
  });

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
}
