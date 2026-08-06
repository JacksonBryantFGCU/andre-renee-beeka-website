import "server-only";

/**
 * Next.js-guarded entry point for the Stripe client.
 *
 * This file exists only to attach the `server-only` package's build-time
 * guard: importing it from a `"use client"` file fails the Next.js build.
 * All actual logic lives in `./stripe-client`, which stays free of this
 * guard so `sanity exec`/tsx CLI scripts (which run outside Next's webpack
 * pipeline, where `server-only` throws unconditionally) can still import it
 * directly.
 *
 * Application route handlers and server components should import from
 * here, not from `./stripe-client`. CLI scripts must do the opposite —
 * import `./stripe-client` directly, never this file.
 */
export * from "./stripe-client";
