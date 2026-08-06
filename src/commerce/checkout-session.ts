import "server-only";

/**
 * Next.js-guarded entry point for Checkout Session creation and Price
 * verification.
 *
 * This file exists only to attach the `server-only` package's build-time
 * guard: importing it from a `"use client"` file fails the Next.js build.
 * All actual logic lives in `./checkout-session-core`, which stays free of
 * this guard so the `commerce:preflight` CLI script can still import
 * `verifyTrustedStripePrice` directly for read-only diagnostics.
 *
 * Application route handlers and server components should import from
 * here, not from `./checkout-session-core`. CLI scripts must do the
 * opposite.
 */
export * from "./checkout-session-core";
