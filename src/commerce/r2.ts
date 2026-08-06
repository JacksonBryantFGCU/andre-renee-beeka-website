import "server-only";

/**
 * Next.js-guarded entry point for the R2 client/delivery utilities.
 *
 * This file exists only to attach the `server-only` package's build-time
 * guard: importing it from a `"use client"` file fails the Next.js build.
 * All actual logic lives in `./r2-client`, which stays free of this guard
 * so `sanity exec`/tsx CLI scripts (which run outside Next's webpack
 * pipeline, where `server-only` throws unconditionally) can still import it
 * directly.
 *
 * Application route handlers and server components should import from
 * here, not from `./r2-client`. CLI scripts must do the opposite — import
 * `./r2-client` directly, never this file.
 */
export * from "./r2-client";
