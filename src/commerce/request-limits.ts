/**
 * Commerce request-body size ceilings.
 *
 * The `Content-Length` check itself is shared infrastructure
 * (`src/server/request-limits.ts`); only the commerce maximums live here.
 */
export { isContentLengthTooLarge } from "@/server/request-limits";

/** Checkout/download bodies are a couple of short strings — generous but not permissive. */
export const MAX_JSON_BODY_BYTES = 4 * 1024;

/** Stripe webhook payloads are compact JSON; this is generous headroom, not an expectation. */
export const MAX_WEBHOOK_BODY_BYTES = 64 * 1024;
