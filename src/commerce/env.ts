import type { CommerceConfigStatus, StripeKeyMode } from "./types";

/**
 * Centralized commerce environment handling — the one place that reads
 * `process.env` for Stripe/R2 configuration (never duplicated elsewhere).
 *
 * This module deliberately does NOT `import "server-only"`: it's a pure
 * config-shape reader with no credential-bearing client, and both
 * `sanity exec`/tsx CLI scripts and the guarded Next wrappers (`./stripe.ts`,
 * `./r2.ts`, which DO carry the `server-only` guard) need to import it. The
 * `server-only` package throws unconditionally outside Next's webpack
 * pipeline, so it can only live on modules CLI scripts never import
 * directly — see the architecture note in `./r2-client.ts`.
 *
 * No `NEXT_PUBLIC_` prefix on any of these variables, and this module is
 * never imported by a `"use client"` file.
 *
 * Every reader here is non-throwing and does no network I/O — it only
 * inspects `process.env`. This module must be safe to call during normal
 * page rendering (readiness resolution) even when commerce is entirely
 * unconfigured, so a public build never breaks because Stripe/R2 env vars
 * are absent. Stricter validation (e.g. rejecting a live key in
 * development) belongs to the lazy client modules (`stripe.ts`, `r2.ts`),
 * which only run when a commerce action is actually attempted.
 *
 * Never log the values read here.
 */

export interface RawStripeEnv {
  secretKey: string;
  webhookSecret: string | null;
  mode: StripeKeyMode;
}

export interface RawR2Env {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  endpoint: string;
}

/** Detects test vs. live from a Stripe secret key's prefix. `null` when the shape is unrecognized. */
export function detectStripeKeyMode(secretKey: string): StripeKeyMode | null {
  if (secretKey.startsWith("sk_test_")) return "test";
  if (secretKey.startsWith("sk_live_")) return "live";
  return null;
}

/** Reads the Stripe configuration, or `null` if it is absent or malformed. Does not throw. */
export function readStripeEnv(): RawStripeEnv | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;

  const mode = detectStripeKeyMode(secretKey);
  if (!mode) return null;

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || null;

  return { secretKey, webhookSecret, mode };
}

/** Reads the R2 configuration, or `null` if any required field is absent. Does not throw. */
export function readR2Env(): RawR2Env | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const endpoint = process.env.R2_ENDPOINT;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !endpoint) return null;

  return { accountId, accessKeyId, secretAccessKey, bucketName, endpoint };
}

export function getSiteUrl(): string | null {
  return process.env.NEXT_PUBLIC_SITE_URL || null;
}

/**
 * Overall commerce configuration status. Used by the readiness resolver and
 * diagnostics to distinguish "nothing set up yet" from "partially set up"
 * from "foundation ready" — never a claim that live payments/downloads work,
 * only that the server-side pieces needed for a future phase are present.
 */
export function getCommerceConfigStatus(): CommerceConfigStatus {
  const stripe = readStripeEnv();
  const r2 = readR2Env();

  if (stripe && r2) return "foundationConfigured";
  if (stripe) return "stripeOnly";
  if (r2) return "r2Only";
  return "unconfigured";
}

/** Whether a Stripe live key would be rejected in the current environment. Pure, no throw. */
export function isLiveKeyRejectedInThisEnvironment(mode: StripeKeyMode): boolean {
  return mode === "live" && process.env.NODE_ENV !== "production";
}
