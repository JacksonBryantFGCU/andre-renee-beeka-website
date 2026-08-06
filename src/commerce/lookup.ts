import "server-only";

/**
 * Next.js-guarded entry point for the trusted commerce lookup.
 *
 * This file exists only to attach the `server-only` package's build-time
 * guard: importing it from a `"use client"` file fails the Next.js build.
 * All actual logic lives in `./lookup-core`, which stays free of this guard
 * so `sanity exec`/tsx CLI scripts can still import it directly.
 *
 * Application route handlers and server components should import from
 * here, not from `./lookup-core`. CLI scripts must do the opposite.
 */
export * from "./lookup-core";
