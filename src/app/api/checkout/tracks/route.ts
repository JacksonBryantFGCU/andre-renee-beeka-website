import { NextResponse, type NextRequest } from "next/server";

import { generateRequestId, logCommerceEvent } from "@/commerce/log";
import { getCanonicalOrigin, isAllowedOrigin } from "@/commerce/origin";
import { CHECKOUT_RATE_LIMIT, checkRateLimit, getClientIdentifier } from "@/commerce/rate-limit";
import { isContentLengthTooLarge, MAX_JSON_BODY_BYTES } from "@/commerce/request-limits";
import {
  buildTrackCheckoutIdempotencyKey,
  createTrackCheckoutSession,
} from "@/commerce/track-checkout-session";
import { validateTrackCheckoutRequestBody } from "@/commerce/track-checkout-request";
import { resolveTrustedTrackSelection } from "@/commerce/track-lookup";

/**
 * Creates a test-mode Stripe-hosted Checkout Session containing one line item
 * per selected track.
 *
 * Accepts exactly `{ albumSlug, selectedTrackIds }` from the browser. Every
 * other value in the resulting Session — each Stripe Price, the amounts, the
 * currency, the total, the quantities, the line-item order, and the
 * success/cancel URLs — is resolved server-side from published content by
 * `resolveTrustedTrackSelection` and verified against Stripe by
 * `createTrackCheckoutSession`. A price, total, or redirect supplied in the
 * request body is rejected by the strict schema, not ignored.
 *
 * Deliberately a separate route from `/api/checkout` rather than a widened
 * version of it: the full-album contract's strictness is load-bearing, and
 * two small strict schemas are safer than one permissive union.
 *
 * This route creates no download and no presigned URL — per-track
 * fulfillment is Phase 11C.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function jsonError(
  op: string,
  requestId: string,
  outcome: string,
  status: number,
  body: Record<string, unknown>,
) {
  logCommerceEvent({ requestId, op, outcome, status });
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const op = "checkout.tracks.create";

  if (isContentLengthTooLarge(request, MAX_JSON_BODY_BYTES)) {
    return jsonError(op, requestId, "bodyTooLarge", 413, { error: "bodyTooLarge" });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError(op, requestId, "invalidContentType", 400, { error: "invalidContentType" });
  }

  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return jsonError(op, requestId, "invalidOrigin", 403, { error: "invalidOrigin" });
  }

  // Shares the album flow's rate-limit scope and budget on purpose: the limit
  // exists to bound Stripe Session creation per client, and a caller should
  // not get a second full allowance simply by switching purchase kind.
  const clientKey = getClientIdentifier(request, "checkout");
  const rateLimit = checkRateLimit(clientKey, CHECKOUT_RATE_LIMIT);
  if (!rateLimit.allowed) {
    logCommerceEvent({ requestId, op, outcome: "rateLimited", status: 429 });
    return NextResponse.json(
      { error: "rateLimited" },
      {
        status: 429,
        headers: { ...NO_STORE_HEADERS, "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(op, requestId, "invalidJson", 400, { error: "invalidJson" });
  }

  const validation = validateTrackCheckoutRequestBody(rawBody);
  if (!validation.ok) {
    // The specific bound is logged, never echoed to the caller.
    return jsonError(op, requestId, validation.reason, 400, { error: "invalidRequest" });
  }

  const { albumSlug, selectedTrackIds } = validation.data;
  logCommerceEvent({
    requestId,
    op,
    outcome: "accepted",
    albumSlug,
    failureCategory: `tracks=${selectedTrackIds.length}`,
  });

  const selection = await resolveTrustedTrackSelection(albumSlug, selectedTrackIds);
  if (!selection.ok) {
    switch (selection.reason) {
      case "sanityUnconfigured":
        return jsonError(op, requestId, "unavailable", 503, { error: "unavailable" });
      case "albumNotFound":
      case "trackNotFound":
        return jsonError(op, requestId, selection.reason, 404, { error: "notFound" });
      case "invalidAlbumSlug":
      case "invalidTrackId":
      case "emptySelection":
      case "duplicateSelection":
      case "tooManyTracks":
        // The schema already rejects these shapes; reaching one here means
        // the two layers disagree, which is a client error either way.
        return jsonError(op, requestId, selection.reason, 400, { error: "invalidRequest" });
      default:
        // trackNotReady, mixedCurrency, unsafeTotal — the selection is
        // structurally fine but not sellable right now.
        return jsonError(op, requestId, selection.reason, 409, { error: "notReady" });
    }
  }

  logCommerceEvent({
    requestId,
    op,
    outcome: "selectionResolved",
    albumSlug: selection.selection.albumSlug,
    failureCategory: `tracks=${selection.selection.tracks.length}`,
  });

  const canonicalOrigin = getCanonicalOrigin();
  if (!canonicalOrigin) {
    return jsonError(op, requestId, "unavailable", 503, { error: "unavailable" });
  }

  const idempotencyKey = buildTrackCheckoutIdempotencyKey(clientKey, albumSlug, selectedTrackIds);
  const session = await createTrackCheckoutSession(
    selection.selection,
    canonicalOrigin,
    idempotencyKey,
  );

  if (!session.ok) {
    if (session.reason === "stripeUnavailable") {
      return jsonError(op, requestId, "stripeUnavailable", 503, { error: "stripeUnavailable" });
    }
    // A Price that does not match trusted content, or a duplicate Price
    // reference, is a server-side configuration fault — not something the
    // customer can fix and not something to describe to them in detail.
    return jsonError(op, requestId, session.reason, 502, { error: "stripeFailure" });
  }

  logCommerceEvent({
    requestId,
    op,
    outcome: "sessionCreated",
    albumSlug: selection.selection.albumSlug,
    status: 200,
  });

  // The Checkout URL is returned to the browser but never logged.
  return NextResponse.json({ url: session.url }, { status: 200, headers: NO_STORE_HEADERS });
}
