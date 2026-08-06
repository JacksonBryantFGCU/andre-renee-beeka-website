import "server-only";

import { createHash } from "node:crypto";

/**
 * A lightweight, in-process, single-instance rate limiter shared by every
 * Route Handler that accepts unauthenticated browser input — Checkout
 * creation, download-link generation, and contact-form submission.
 *
 * **This is not globally consistent across multiple serverless instances or
 * deployment regions.** Each running instance keeps its own in-memory
 * counters, so a client whose requests are load-balanced across instances
 * can exceed the stated limit by roughly a factor of the instance count.
 * That is an accepted V1 tradeoff for a small artist website: it still
 * meaningfully slows down a single-instance bot loop and costs nothing to
 * operate, but it is not a substitute for a shared store (Redis/Upstash/a
 * database) if this site ever needs a harder guarantee — introducing one
 * for this alone was judged not worth the operational cost at this scale.
 * Counters also reset whenever an instance restarts or is recycled.
 *
 * Counters live for the process's lifetime and are never persisted, logged,
 * or exposed to the client beyond the standard `Retry-After` header.
 *
 * Each caller supplies its own `scope` to `getClientIdentifier`, so limits
 * for different operations never consume one another's budget.
 */

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

/**
 * Explicit, opt-in test bypass only — requires `NODE_ENV === "test"` plus an
 * explicit env flag, so it can never silently activate in development or
 * production. `COMMERCE_RATE_LIMIT_BYPASS` predates this module being shared
 * and is still honored; `RATE_LIMIT_TEST_BYPASS` is the scope-agnostic name.
 */
function isBypassEnabled(): boolean {
  if (process.env.NODE_ENV !== "test") return false;
  return process.env.RATE_LIMIT_TEST_BYPASS === "1" || process.env.COMMERCE_RATE_LIMIT_BYPASS === "1";
}

export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  if (isBypassEnabled()) {
    return { allowed: true, remaining: config.limit, retryAfterSeconds: 0, limit: config.limit };
  }

  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + config.windowMs });
    return { allowed: true, remaining: config.limit - 1, retryAfterSeconds: 0, limit: config.limit };
  }

  if (existing.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      limit: config.limit,
    };
  }

  existing.count += 1;
  return { allowed: true, remaining: config.limit - existing.count, retryAfterSeconds: 0, limit: config.limit };
}

/**
 * A privacy-conscious per-client key: a truncated one-way hash of the
 * best-available client IP header, never the raw address, and never logged
 * — it exists only as an in-memory Map key. `scope` keeps each operation's
 * limits independent of the others for the same client.
 */
export function getClientIdentifier(request: { headers: Headers }, scope: string): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const candidate = forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const hash = createHash("sha256").update(candidate).digest("hex").slice(0, 16);
  return `${scope}:${hash}`;
}

/** Test-only: clears all buckets between test cases so state doesn't leak. */
export function __resetRateLimitsForTests(): void {
  buckets.clear();
}
