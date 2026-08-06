import "server-only";

import { CommerceConfigError } from "./errors";
import { getStripeClient } from "./stripe";
import { classifyStripeError } from "./stripe-errors";

/**
 * Reusable, guarded verification of a Stripe Checkout Session, built for the
 * `/purchase/success` page and reused by the Phase 7D webhook and the
 * fulfillment authorizer.
 *
 * Returns a sanitized domain outcome only — never a raw Stripe Session, and
 * never enough information to grant a download. R2/fulfillment stays
 * entirely separate from this module.
 *
 * Phase 7E historical-Price policy ("Policy B" — see README "Historical
 * Price policy"): this function intentionally does **not** compare the
 * Session's price/amount/currency against the *current* trusted Sanity
 * commerce mapping. It only checks that the Session's own Stripe-recorded
 * fields are internally consistent (the line item's price accounts for the
 * charged amount/currency). Comparing against Sanity's *current* mapping
 * happens exactly once, at Checkout Session creation time
 * (`src/commerce/checkout-session.ts`) — after that, a genuinely paid
 * Session, retrieved from Stripe using our own secret key, is trusted on
 * its own authority for what it charged. This means a Session paid before
 * a later Price/amount change in Sanity still verifies as `validPaid`;
 * whether it can still be *fulfilled* is a separate, current-state question
 * `src/commerce/download-authorization.ts` answers fresh on every request.
 */

const CHECKOUT_SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]+$/;

export type SessionVerificationOutcome =
  | { outcome: "validPaid"; albumSlug: string; formatId: string; amountTotal: number; currency: string }
  | { outcome: "validUnpaid"; albumSlug: string; formatId: string }
  | { outcome: "expired"; albumSlug: string; formatId: string }
  | { outcome: "invalidSessionId" }
  | { outcome: "notFound" }
  | { outcome: "metadataMismatch" }
  | { outcome: "priceMismatch" }
  | { outcome: "amountMismatch" }
  | { outcome: "currencyMismatch" }
  | { outcome: "lineItemMismatch" }
  | { outcome: "wrongMode" }
  | { outcome: "liveModeRejected" }
  | { outcome: "stripeUnavailable" };

export function isValidCheckoutSessionId(value: string): boolean {
  return CHECKOUT_SESSION_ID_PATTERN.test(value);
}

export async function verifyCheckoutSession(sessionId: string): Promise<SessionVerificationOutcome> {
  if (!isValidCheckoutSessionId(sessionId)) {
    return { outcome: "invalidSessionId" };
  }

  let client;
  try {
    client = getStripeClient();
  } catch (error) {
    if (error instanceof CommerceConfigError) {
      return { outcome: "stripeUnavailable" };
    }
    throw error;
  }

  let session;
  try {
    session = await client.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items", "line_items.data.price"],
    });
  } catch (error) {
    // A genuinely nonexistent/malformed Session ID is a permanent "no such
    // Session" — everything else (network/API/rate-limit trouble) is
    // treated as transient so a caller (the webhook, in particular) can
    // choose to signal "retry me later" instead of a false permanent denial.
    return { outcome: classifyStripeError(error) === "invalidRequest" ? "notFound" : "stripeUnavailable" };
  }

  if (session.livemode) {
    return { outcome: "liveModeRejected" };
  }
  if (session.mode !== "payment") {
    return { outcome: "wrongMode" };
  }

  const albumSlug = session.metadata?.albumSlug;
  const formatId = session.metadata?.formatId;
  if (!albumSlug || !formatId) {
    return { outcome: "metadataMismatch" };
  }

  const lineItems = session.line_items?.data ?? [];
  if (lineItems.length !== 1) {
    return { outcome: "lineItemMismatch" };
  }
  const item = lineItems[0];
  if (item.quantity !== 1) {
    return { outcome: "lineItemMismatch" };
  }

  // Internal consistency only — the line item's own price must account for
  // what the Session says it charged. This is not a comparison against the
  // *current* trusted Sanity price (see the Policy B note above); Stripe's
  // own record of what was actually charged is authoritative on its own.
  const itemPrice = typeof item.price === "string" ? null : item.price;
  if (!itemPrice) {
    return { outcome: "priceMismatch" };
  }
  if (itemPrice.currency !== session.currency) {
    return { outcome: "currencyMismatch" };
  }
  if (session.amount_total == null || itemPrice.unit_amount !== session.amount_total) {
    return { outcome: "amountMismatch" };
  }

  if (session.status === "expired") {
    return { outcome: "expired", albumSlug, formatId };
  }

  if (session.payment_status === "paid") {
    return {
      outcome: "validPaid",
      albumSlug,
      formatId,
      amountTotal: session.amount_total,
      currency: session.currency,
    };
  }

  return { outcome: "validUnpaid", albumSlug, formatId };
}
