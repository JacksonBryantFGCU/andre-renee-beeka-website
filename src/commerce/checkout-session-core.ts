import type Stripe from "stripe";

import { CommerceConfigError } from "./errors";
import { buildCancelUrl, buildSuccessUrl } from "./origin";
import { getConfiguredStripeMode, getStripeClient } from "./stripe-client";
import { classifyStripeError } from "./stripe-errors";
import type { StripePriceRef, TrustedCommerceLookup } from "./types";

/**
 * Pure, CLI-safe core for trusted-Price verification and test-mode Checkout
 * Session creation. This module deliberately does NOT `import "server-only"`
 * — it is imported both by Next server code (via the guarded
 * `./checkout-session.ts` wrapper) and by the `commerce:preflight` CLI
 * script, which needs read-only Price verification without creating a
 * Session. Application route handlers and server components should import
 * `./checkout-session.ts`, never this file directly.
 *
 * Every value that ends up in a Checkout Session (price, quantity, success
 * and cancel URLs, metadata) is either re-fetched from Stripe against the
 * trusted Sanity-sourced `TrustedCommerceLookup` or built from server
 * configuration — nothing here originates from the browser. Fails closed on
 * any mismatch: this module never falls back to an unverified price or an
 * unrequested amount.
 */

export type PriceVerificationFailureDetail =
  | "notFound"
  | "inactive"
  | "modeMismatch"
  | "notOneTime"
  | "currencyMismatch"
  | "amountMismatch"
  | "productMismatch";

export type PriceVerificationResult =
  | { ok: true; stripePrice: Stripe.Price }
  | { ok: false; reason: "stripeUnavailable" }
  | { ok: false; reason: "priceInvalid"; detail: PriceVerificationFailureDetail };

/**
 * Retrieves and verifies a trusted Stripe Price against the Sanity-sourced
 * reference, without creating anything. Read-only — safe to call from a
 * diagnostic script as well as from `createTestCheckoutSession` below.
 *
 * The Price's `livemode` must *match the currently configured Stripe key's
 * mode*, not be unconditionally `false` — this is what lets the same
 * verification logic serve both test-mode Checkout today and live-mode
 * Checkout once the site is deployed with a live secret key (Phase 7F);
 * `src/commerce/env.ts`'s `isLiveKeyRejectedInThisEnvironment` already
 * refuses to construct a live client outside production, so this function
 * never has to choose a mode itself.
 */
export async function verifyTrustedStripePrice(
  client: Stripe,
  trustedPrice: StripePriceRef,
): Promise<PriceVerificationResult> {
  let stripePrice: Stripe.Price;
  try {
    stripePrice = await client.prices.retrieve(trustedPrice.priceId, { expand: ["product"] });
  } catch (error) {
    if (classifyStripeError(error) === "transient") {
      return { ok: false, reason: "stripeUnavailable" };
    }
    return { ok: false, reason: "priceInvalid", detail: "notFound" };
  }

  if (!stripePrice.active) {
    return { ok: false, reason: "priceInvalid", detail: "inactive" };
  }
  const configuredMode = getConfiguredStripeMode();
  if (configuredMode === null || stripePrice.livemode !== (configuredMode === "live")) {
    return { ok: false, reason: "priceInvalid", detail: "modeMismatch" };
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

  return { ok: true, stripePrice };
}

export type CheckoutSessionResult =
  | { ok: true; url: string }
  | { ok: false; reason: "stripeUnavailable" }
  | { ok: false; reason: "priceInvalid"; detail: PriceVerificationFailureDetail }
  | { ok: false; reason: "stripeError" };

/**
 * Deterministic Stripe idempotency key for one Checkout attempt.
 *
 * Deliberately **not** a static per-album/format key: Stripe caches
 * idempotency keys for 24 hours, and a static key would collapse two
 * different customers' purchases of the same format into the same Session
 * — the second customer would be handed the first customer's Checkout
 * Session. Scoping by `clientKey` (an already privacy-conscious per-client
 * hash — see `getClientIdentifier`) keeps different customers' attempts
 * independent, while the time bucket lets a genuinely new purchase attempt
 * a few seconds later (or the next day) create a fresh Session normally —
 * this only collapses near-simultaneous duplicates of the same request from
 * the same client, such as a double form submission or an infra-level retry.
 */
export function buildCheckoutIdempotencyKey(clientKey: string, albumSlug: string, formatId: string): string {
  const windowBucket = Math.floor(Date.now() / 10_000); // 10-second collapse window
  return `checkout:${clientKey}:${albumSlug}:${formatId}:${windowBucket}`;
}

export async function createTestCheckoutSession(
  lookup: TrustedCommerceLookup,
  canonicalOrigin: string,
  idempotencyKey?: string,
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

  const priceVerification = await verifyTrustedStripePrice(client, trustedPrice);
  if (!priceVerification.ok) {
    return priceVerification;
  }

  try {
    const session = await client.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [{ price: trustedPrice.priceId, quantity: 1 }],
        success_url: buildSuccessUrl(canonicalOrigin),
        cancel_url: buildCancelUrl(canonicalOrigin, lookup.albumSlug),
        metadata: {
          albumSlug: lookup.albumSlug,
          formatId: lookup.formatId,
          commerceSchemaVersion: "1",
        },
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );

    if (!session.url) {
      return { ok: false, reason: "stripeError" };
    }

    return { ok: true, url: session.url };
  } catch (error) {
    if (classifyStripeError(error) === "transient") {
      return { ok: false, reason: "stripeUnavailable" };
    }
    return { ok: false, reason: "stripeError" };
  }
}
