import "server-only";

import { CommerceConfigError } from "./errors";
import { buildCancelUrl, buildSuccessUrl } from "./origin";
import { getStripeClient } from "./stripe";
import type { TrustedCommerceLookup } from "./types";

/**
 * Verifies the trusted Stripe Price and creates a test-mode Stripe-hosted
 * Checkout Session for a `testReady` digital format.
 *
 * Every value that ends up in the Checkout Session (price, quantity, success
 * and cancel URLs, metadata) is either re-fetched from Stripe against the
 * trusted Sanity-sourced `TrustedCommerceLookup` or built from server
 * configuration — nothing here originates from the browser. Fails closed on
 * any mismatch: this function never falls back to an unverified price or an
 * unrequested amount.
 */

export type PriceVerificationFailureDetail =
  | "notFound"
  | "inactive"
  | "liveMode"
  | "notOneTime"
  | "currencyMismatch"
  | "amountMismatch"
  | "productMismatch";

export type CheckoutSessionResult =
  | { ok: true; url: string }
  | { ok: false; reason: "stripeUnavailable" }
  | { ok: false; reason: "priceInvalid"; detail: PriceVerificationFailureDetail }
  | { ok: false; reason: "stripeError" };

export async function createTestCheckoutSession(
  lookup: TrustedCommerceLookup,
  canonicalOrigin: string,
): Promise<CheckoutSessionResult> {
  const trustedPrice = lookup.price;
  // The trusted lookup only ever returns `ok: true` for a `testReady`
  // format, which requires a shape-valid `price` — this is unreachable in
  // practice, but keeps this function safe to call with any lookup value.
  if (!trustedPrice) {
    return { ok: false, reason: "priceInvalid", detail: "notFound" };
  }

  let client;
  try {
    client = getStripeClient();
  } catch (error) {
    if (error instanceof CommerceConfigError) {
      return { ok: false, reason: "stripeUnavailable" };
    }
    throw error;
  }

  let stripePrice;
  try {
    stripePrice = await client.prices.retrieve(trustedPrice.priceId, { expand: ["product"] });
  } catch {
    return { ok: false, reason: "priceInvalid", detail: "notFound" };
  }

  if (!stripePrice.active) {
    return { ok: false, reason: "priceInvalid", detail: "inactive" };
  }
  if (stripePrice.livemode) {
    return { ok: false, reason: "priceInvalid", detail: "liveMode" };
  }
  if (stripePrice.type !== "one_time" || stripePrice.recurring) {
    return { ok: false, reason: "priceInvalid", detail: "notOneTime" };
  }
  if (stripePrice.currency !== trustedPrice.currency) {
    return { ok: false, reason: "priceInvalid", detail: "currencyMismatch" };
  }
  if (stripePrice.unit_amount !== trustedPrice.unitAmount) {
    return { ok: false, reason: "priceInvalid", detail: "amountMismatch" };
  }
  if (trustedPrice.productId) {
    const productId = typeof stripePrice.product === "string" ? stripePrice.product : stripePrice.product?.id;
    if (productId !== trustedPrice.productId) {
      return { ok: false, reason: "priceInvalid", detail: "productMismatch" };
    }
  }

  try {
    const session = await client.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: trustedPrice.priceId, quantity: 1 }],
      success_url: buildSuccessUrl(canonicalOrigin),
      cancel_url: buildCancelUrl(canonicalOrigin, lookup.albumSlug),
      metadata: {
        albumSlug: lookup.albumSlug,
        formatId: lookup.formatId,
        commerceSchemaVersion: "1",
      },
    });

    if (!session.url) {
      return { ok: false, reason: "stripeError" };
    }

    return { ok: true, url: session.url };
  } catch {
    return { ok: false, reason: "stripeError" };
  }
}
