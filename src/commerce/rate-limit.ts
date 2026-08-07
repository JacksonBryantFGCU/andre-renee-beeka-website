import type { RateLimitConfig } from "@/server/rate-limit";

/**
 * Commerce rate-limit policy.
 *
 * The limiter itself is shared infrastructure (`src/server/rate-limit.ts`) —
 * it is used by the contact form too. Only the commerce *limits* live here.
 * Existing commerce imports of `checkRateLimit`/`getClientIdentifier` from
 * this module keep working via the re-export below.
 */
export {
  checkRateLimit,
  getClientIdentifier,
  __resetRateLimitsForTests,
  type RateLimitConfig,
  type RateLimitResult,
} from "@/server/rate-limit";

/** Checkout creation: conservative for a small-catalogue artist site. */
export const CHECKOUT_RATE_LIMIT: RateLimitConfig = { limit: 10, windowMs: 10 * 60 * 1000 };

/** Download-link generation: a legitimate customer may reasonably click Download Album a few times. */
export const DOWNLOAD_RATE_LIMIT: RateLimitConfig = { limit: 20, windowMs: 10 * 60 * 1000 };

/**
 * Per-track download-link generation, in its own scope.
 *
 * Higher than the album limit because one purchase legitimately produces
 * several requests: a customer who bought five tracks clicks five times, and
 * links expire in five minutes, so re-requesting a few of them is normal
 * behavior rather than abuse. Still far below what scripted enumeration would
 * need, and each request must still name a track that Stripe confirms was
 * paid for in that Session.
 */
export const TRACK_DOWNLOAD_RATE_LIMIT: RateLimitConfig = { limit: 30, windowMs: 10 * 60 * 1000 };
