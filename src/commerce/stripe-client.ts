import Stripe from "stripe";

import { isLiveKeyRejectedInThisEnvironment, readStripeEnv } from "./env";
import { CommerceConfigError } from "./errors";

/**
 * Pure, CLI-safe Stripe client foundation. This module deliberately does
 * NOT `import "server-only"` — it is imported directly both by Next server
 * code (via the guarded `./stripe.ts` wrapper) and by standalone
 * `sanity exec`/tsx CLI scripts, which cannot tolerate that package (see the
 * note in `env.ts`). Application route handlers and server components
 * should import `./stripe.ts`, never this file directly, so a stray Client
 * Component import still fails the build.
 *
 * Lazy: nothing here runs at module import time, so importing this file
 * never makes a network call and never throws in an environment with no
 * Stripe configuration. `getStripeClient()` only runs when a caller
 * actually needs a client (currently: diagnostics only — no Checkout
 * Session, Payment Intent, Product, Price, or Charge creation exists in
 * this phase).
 *
 * Errors thrown here are sanitized: they describe *what* is wrong, never
 * the secret value itself.
 */

let cachedClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (cachedClient) return cachedClient;

  const env = readStripeEnv();
  if (!env) {
    throw new CommerceConfigError(
      "Stripe is not configured: STRIPE_SECRET_KEY is missing or does not look like a Stripe secret key.",
    );
  }

  if (isLiveKeyRejectedInThisEnvironment(env.mode)) {
    throw new CommerceConfigError(
      "Refusing to use a live Stripe secret key outside production (NODE_ENV is not \"production\").",
    );
  }

  cachedClient = new Stripe(env.secretKey);
  return cachedClient;
}

/** The Stripe mode ("test" | "live") currently configured, without constructing a client. Non-throwing. */
export function getConfiguredStripeMode(): "test" | "live" | null {
  return readStripeEnv()?.mode ?? null;
}

/**
 * Harmless authenticated diagnostic: confirms the configured key
 * authenticates and reports whether it is in test mode. Intended to be
 * invoked only by an explicit developer command (see
 * `scripts/commerce-diagnose.ts`) — never during application startup or
 * page rendering, and never returns account details beyond the boolean
 * test-mode flag.
 */
export async function probeStripeAuthentication(): Promise<{ authenticated: true; livemode: boolean }> {
  const client = getStripeClient();
  // Balance retrieval is a read-only, side-effect-free call available to any
  // valid secret key and is the standard way to confirm authentication
  // without creating or mutating anything.
  const balance = await client.balance.retrieve();
  return { authenticated: true, livemode: balance.livemode };
}
