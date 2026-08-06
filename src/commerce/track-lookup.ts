import "server-only";

/**
 * Next.js-guarded entry point for the trusted individual-track lookups.
 *
 * Exists only to attach the `server-only` build-time guard: importing this
 * from a `"use client"` file fails the build, which is what keeps a Stripe
 * Price ID or a private R2 object key from ever reaching the browser. The
 * logic lives in `./track-lookup-core`, which stays unguarded so CLI scripts
 * can import it directly.
 *
 * Route handlers and server components import from here. CLI scripts do the
 * opposite.
 */
export * from "./track-lookup-core";
