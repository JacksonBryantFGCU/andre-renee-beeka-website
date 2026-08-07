import { NextResponse, type NextRequest } from "next/server";

import { generateRequestId, logCommerceEvent } from "@/commerce/log";
import { MAX_WEBHOOK_BODY_BYTES, isContentLengthTooLarge } from "@/commerce/request-limits";
import { verifyCheckoutSession } from "@/commerce/session-verifier";
import { verifyTrackCheckoutSession } from "@/commerce/track-session-verifier";
import { verifyWebhookSignature } from "@/commerce/webhook-verify";

/**
 * Stripe webhook receiver.
 *
 * Verifies the raw-body signature against `STRIPE_WEBHOOK_SECRET`, then
 * re-verifies the referenced Checkout Session directly from Stripe (never
 * trusting the event payload itself) using the same `verifyCheckoutSession`
 * the success page and `/api/download` use.
 *
 * This route performs no irreversible local mutation — no email, no R2
 * upload/move/delete, no persisted record, and no presigning — so repeated
 * delivery of the same or a duplicate event is inherently harmless. There
 * is no database in this phase, so there is no durable event-id
 * deduplication; see the README "Duplicate webhook behavior" section.
 *
 * Response-code policy (Phase 7E — see README "Webhook resilience"):
 * successfully handled or safely-ignored events return a fast `2xx`, a
 * genuinely temporary failure (Stripe itself unreachable during
 * re-verification) returns a retryable `5xx` so Stripe tries again later,
 * and a *permanent* business-state mismatch (bad metadata, live-mode,
 * wrong mode, price/amount inconsistency) still returns `2xx` — retrying
 * those would never change the outcome, and Stripe would otherwise retry
 * for up to three days for no benefit.
 *
 * Requires the Node.js runtime: raw-body signature verification and the
 * Stripe SDK are not guaranteed to behave correctly on the Edge runtime.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const op = "webhook.receive";

const HANDLED_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
]);

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();

  if (isContentLengthTooLarge(request, MAX_WEBHOOK_BODY_BYTES)) {
    logCommerceEvent({ requestId, op, outcome: "bodyTooLarge", status: 413 });
    return NextResponse.json({ error: "bodyTooLarge" }, { status: 413, headers: NO_STORE_HEADERS });
  }

  // Read the exact raw body — never `request.json()` — so the signature is
  // verified against the bytes Stripe actually signed.
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  const verification = await verifyWebhookSignature(rawBody, signature);
  if (!verification.ok) {
    logCommerceEvent({ requestId, op, outcome: verification.reason });
    if (verification.reason === "missingSecret" || verification.reason === "stripeUnavailable") {
      return NextResponse.json({ error: "unavailable" }, { status: 503, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ error: "invalidRequest" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const event = verification.event;
  logCommerceEvent({ requestId, op, outcome: "signatureVerified", eventId: event.id });

  if (!HANDLED_EVENT_TYPES.has(event.type)) {
    logCommerceEvent({ requestId, op, outcome: "ignoredUnsupportedType", eventId: event.id, status: 200 });
    return NextResponse.json({ received: true }, { status: 200, headers: NO_STORE_HEADERS });
  }

  const eventObject = event.data.object as { id?: unknown };
  const sessionId = typeof eventObject.id === "string" ? eventObject.id : null;
  if (!sessionId) {
    logCommerceEvent({ requestId, op, outcome: "missingSessionId", eventId: event.id, status: 200 });
    return NextResponse.json({ received: true }, { status: 200, headers: NO_STORE_HEADERS });
  }

  if (event.type === "checkout.session.async_payment_failed") {
    // No download is generated or authorized on a failed delayed payment.
    logCommerceEvent({
      requestId,
      op,
      outcome: "asyncPaymentFailed",
      eventId: event.id,
      sessionId,
      status: 200,
    });
    return NextResponse.json({ received: true }, { status: 200, headers: NO_STORE_HEADERS });
  }

  // checkout.session.completed and .async_payment_succeeded both re-verify
  // the Session fresh from Stripe rather than trusting anything in the
  // event payload. This is the same safe, idempotent check
  // `authorizeDigitalDownload` and the success page perform — running it
  // again here has no side effect, and generates no presigned URL.
  //
  // The event's own metadata selects WHICH verifier runs, and nothing more.
  // That is safe because each verifier independently re-reads the purchase
  // kind from the Session it retrieves from Stripe with our secret key: a
  // forged or stale `purchaseKind` can only cause the wrong verifier to be
  // tried, which returns a safe permanent mismatch rather than authorizing
  // anything. Signature verification above is unchanged and still gates
  // everything here.
  const eventMetadata = (event.data.object as { metadata?: Record<string, unknown> }).metadata;
  const isTrackPurchase = eventMetadata?.purchaseKind === "tracks";

  const result = isTrackPurchase
    ? await verifyTrackCheckoutSession(sessionId)
    : await verifyCheckoutSession(sessionId);

  if (result.outcome === "stripeUnavailable") {
    // Our own re-verification call failed for a transient reason — ask
    // Stripe to retry this delivery later rather than silently swallowing
    // a real outage as a false "handled" acknowledgement.
    logCommerceEvent({
      requestId,
      op,
      outcome: "verificationUnavailable",
      eventId: event.id,
      sessionId,
      status: 503,
    });
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: NO_STORE_HEADERS });
  }

  // Both purchase kinds have exactly one "paid and verified" outcome; every
  // other outcome is a permanent business-state mismatch that retrying would
  // not change, so it is logged and acknowledged rather than retried.
  const verified = result.outcome === "validPaid" || result.outcome === "validPaidTracks";

  logCommerceEvent({
    requestId,
    op,
    outcome: result.outcome,
    eventId: event.id,
    sessionId,
    status: 200,
    failureCategory: verified ? undefined : result.outcome,
  });

  return NextResponse.json({ received: true }, { status: 200, headers: NO_STORE_HEADERS });
}
