import "server-only";

/**
 * Next.js-guarded entry point for multi-line track Checkout.
 *
 * Exists only to attach the `server-only` build-time guard: importing it from
 * a `"use client"` file fails the build, which is what keeps Stripe Price IDs
 * out of the browser bundle. The logic lives in
 * `./track-checkout-session-core`, which stays unguarded so CLI scripts can
 * use its read-only Price verification.
 *
 * Route handlers import from here. CLI scripts do the opposite.
 */
export * from "./track-checkout-session-core";
