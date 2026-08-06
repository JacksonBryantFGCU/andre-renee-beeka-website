import "server-only";

import type Stripe from "stripe";

import { readStripeEnv } from "./env";
import { CommerceConfigError } from "./errors";
import { getStripeClient } from "./stripe";
import { isValidWebhookSecretShape } from "./validation";

/**
 * Raw-body Stripe webhook signature verification.
 *
 * The webhook secret is read from `STRIPE_WEBHOOK_SECRET` only — never from
 * request input — and this module never logs it or the raw body. Callers
 * must pass the exact, unparsed request body text: signature verification
 * fails if the body was JSON-parsed and re-serialized first.
 */

export type WebhookVerificationResult =
  | { ok: true; event: Stripe.Event }
  | { ok: false; reason: "missingSecret" | "missingSignature" | "invalidSignature" | "stripeUnavailable" };

export async function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
): Promise<WebhookVerificationResult> {
  const webhookSecret = readStripeEnv()?.webhookSecret;
  if (!webhookSecret || !isValidWebhookSecretShape(webhookSecret)) {
    return { ok: false, reason: "missingSecret" };
  }

  if (!signatureHeader) {
    return { ok: false, reason: "missingSignature" };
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

  try {
    const event = await client.webhooks.constructEventAsync(rawBody, signatureHeader, webhookSecret);
    return { ok: true, event };
  } catch {
    return { ok: false, reason: "invalidSignature" };
  }
}
