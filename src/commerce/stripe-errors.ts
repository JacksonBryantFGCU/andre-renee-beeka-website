import Stripe from "stripe";

/**
 * Classifies a caught Stripe SDK error so callers can decide whether a
 * failure is worth retrying (a transient network/API/rate-limit problem) or
 * is a permanent statement about the request itself (e.g. "no such Session"
 * / "no such Price"). Pure — never logs, never inspects a secret value.
 *
 * This is what lets the webhook route return a retryable `5xx` for a
 * genuine Stripe outage while still returning a fast `2xx`/`4xx` for a
 * permanent business-state mismatch that retrying would never fix.
 */
export type StripeErrorClassification = "transient" | "invalidRequest" | "unknown";

export function classifyStripeError(error: unknown): StripeErrorClassification {
  if (
    error instanceof Stripe.errors.StripeConnectionError ||
    error instanceof Stripe.errors.StripeAPIError ||
    error instanceof Stripe.errors.StripeRateLimitError
  ) {
    return "transient";
  }
  if (error instanceof Stripe.errors.StripeInvalidRequestError) {
    return "invalidRequest";
  }
  return "unknown";
}
