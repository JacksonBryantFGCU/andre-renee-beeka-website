import type { RateLimitConfig } from "@/server/rate-limit";

/**
 * Contact-form rate-limit policy.
 *
 * Kept separate from the Checkout and download limits — they use the shared
 * limiter but their own `scope`, so a visitor buying a record can still send
 * a message and vice versa.
 *
 * Five per hour is generous for a human (a follow-up, a correction, a second
 * question) and hostile to a submission loop. The limiter is in-process and
 * therefore not globally consistent across serverless instances — see the
 * note in `src/server/rate-limit.ts`.
 */
export const CONTACT_RATE_LIMIT: RateLimitConfig = { limit: 5, windowMs: 60 * 60 * 1000 };

/** Keeps contact counters independent of `checkout` and `download`. */
export const CONTACT_RATE_LIMIT_SCOPE = "contact";

/**
 * Contact bodies are a name, an address, and up to 5000 characters of
 * message. 16 KB covers a full-length message in any ordinary script,
 * including 3-byte CJK (5000 characters ≈ 15 KB). A body large enough to be
 * refused here would have to be almost entirely 4-byte glyphs — the schema
 * would reject that message anyway; this check just refuses it sooner and
 * more cheaply.
 */
export const MAX_CONTACT_BODY_BYTES = 16 * 1024;
