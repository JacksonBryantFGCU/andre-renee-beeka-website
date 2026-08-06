/**
 * Shared request-body size ceilings for the commerce Route Handlers.
 *
 * Checked against the `Content-Length` header before any expensive parsing
 * or verification work — a request with no `Content-Length` (e.g.
 * chunked/streamed) falls through to normal parsing rather than being
 * blocked outright, since Node's own body-size limits and this
 * application's tiny, strictly-validated schemas already bound the damage.
 * This is a fast, cheap first line of defense, not the only one.
 */

/** Checkout/download bodies are a couple of short strings — generous but not permissive. */
export const MAX_JSON_BODY_BYTES = 4 * 1024;

/** Stripe webhook payloads are compact JSON; this is generous headroom, not an expectation. */
export const MAX_WEBHOOK_BODY_BYTES = 64 * 1024;

export function isContentLengthTooLarge(request: { headers: Headers }, maxBytes: number): boolean {
  const contentLength = request.headers.get("content-length");
  if (!contentLength) return false;
  const size = Number(contentLength);
  return Number.isFinite(size) && size > maxBytes;
}
