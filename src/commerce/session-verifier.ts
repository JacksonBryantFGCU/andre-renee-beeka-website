import "server-only";

import { CommerceConfigError } from "./errors";
import { getTrustedCommerceFormat } from "./lookup";
import { getStripeClient } from "./stripe";

/**
 * Reusable, guarded verification of a Stripe Checkout Session, built for the
 * `/purchase/success` page and reusable as-is for the Phase 7D webhook.
 *
 * Returns a sanitized domain outcome only — never a raw Stripe Session, and
 * never enough information to grant a download. R2/fulfillment stays
 * entirely separate from this module.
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
  } catch {
    return { outcome: "notFound" };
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

  const lookup = await getTrustedCommerceFormat(albumSlug, formatId);
  if (!lookup.ok) {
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

  const itemPrice = typeof item.price === "string" ? null : item.price;
  if (!itemPrice || itemPrice.id !== lookup.lookup.price?.priceId) {
    return { outcome: "priceMismatch" };
  }
  if (session.currency !== lookup.lookup.price?.currency) {
    return { outcome: "currencyMismatch" };
  }
  if (session.amount_total == null || session.amount_total !== lookup.lookup.price?.unitAmount) {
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
