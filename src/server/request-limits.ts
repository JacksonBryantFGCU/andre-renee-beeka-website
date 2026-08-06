/**
 * Shared request-body size ceiling check for every JSON Route Handler.
 *
 * Checked against the `Content-Length` header before any expensive parsing
 * or verification work — a request with no `Content-Length` (e.g.
 * chunked/streamed) falls through to normal parsing rather than being
 * blocked outright, since Node's own body-size limits and this
 * application's tiny, strictly-validated schemas already bound the damage.
 * This is a fast, cheap first line of defense, not the only one.
 *
 * The per-route maximums themselves live with the route's own domain
 * (`src/commerce/request-limits.ts`, `src/contact/request-limits.ts`).
 */
export function isContentLengthTooLarge(request: { headers: Headers }, maxBytes: number): boolean {
  const contentLength = request.headers.get("content-length");
  if (!contentLength) return false;
  const size = Number(contentLength);
  return Number.isFinite(size) && size > maxBytes;
}
