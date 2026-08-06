import { NextResponse, type NextRequest } from "next/server";

import { maskIdentifier } from "@/commerce/validation";
import { verifyCheckoutSession } from "@/commerce/session-verifier";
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
 * upload/move/delete, no persisted record — so repeated delivery of the
 * same or a duplicate event is inherently harmless. There is no database in
 * this phase, so there is no durable event-id deduplication; see the README
 * "Duplicate webhook behavior" section.
 *
 * Requires the Node.js runtime: raw-body signature verification and the
 * Stripe SDK are not guaranteed to behave correctly on the Edge runtime.
 */
export const runtime = "nodejs";

const HANDLED_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
]);

function devLog(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") {
    console.log("[api/stripe/webhook]", ...args);
  }
}

export async function POST(request: NextRequest) {
  // Read the exact raw body — never `request.json()` — so the signature is
  // verified against the bytes Stripe actually signed.
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  const verification = await verifyWebhookSignature(rawBody, signature);
  if (!verification.ok) {
    devLog("signature verification failed", verification.reason);
    if (verification.reason === "missingSecret" || verification.reason === "stripeUnavailable") {
      return NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const event = verification.event;
  devLog("event received", event.type, maskIdentifier(event.id));

  if (!HANDLED_EVENT_TYPES.has(event.type)) {
    devLog("event ignored (unsupported type)");
    return NextResponse.json({ received: true }, { status: 200 });
  }

  const eventObject = event.data.object as { id?: unknown };
  const sessionId = typeof eventObject.id === "string" ? eventObject.id : null;
  if (!sessionId) {
    devLog("event payload missing session id");
    return NextResponse.json({ received: true }, { status: 200 });
  }

  devLog("session", maskIdentifier(sessionId));

  if (event.type === "checkout.session.async_payment_failed") {
    // No download is generated or authorized on a failed delayed payment.
    devLog("async payment failed — fulfillment eligible=false");
    return NextResponse.json({ received: true }, { status: 200 });
  }

  // checkout.session.completed and .async_payment_succeeded both re-verify
  // the Session fresh from Stripe rather than trusting anything in the
  // event payload. This is the same safe, idempotent check
  // `authorizeDigitalDownload` (Phase 7D) and the success page perform —
  // running it again here has no side effect.
  const result = await verifyCheckoutSession(sessionId);
  devLog("verification outcome", result.outcome, "fulfillmentEligible", result.outcome === "validPaid");

  return NextResponse.json({ received: true }, { status: 200 });
}
