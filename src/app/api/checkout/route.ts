import { NextResponse, type NextRequest } from "next/server";

import { buildCheckoutIdempotencyKey, createTestCheckoutSession } from "@/commerce/checkout-session";
import { validateCheckoutRequestBody } from "@/commerce/checkout-request";
import { getTrustedCommerceFormat } from "@/commerce/lookup";
import { generateRequestId, logCommerceEvent } from "@/commerce/log";
import { getCanonicalOrigin, isAllowedOrigin } from "@/commerce/origin";
import { CHECKOUT_RATE_LIMIT, checkRateLimit, getClientIdentifier } from "@/commerce/rate-limit";
import { isContentLengthTooLarge, MAX_JSON_BODY_BYTES } from "@/commerce/request-limits";

/**
 * Creates a test-mode Stripe-hosted Checkout Session for a `testReady`
 * digital format.
 *
 * Accepts exactly `{ albumSlug, formatId }` from the browser — every other
 * value that ends up in the Checkout Session (Price, amount, currency,
 * success/cancel URL) is resolved server-side from the trusted commerce
 * lookup and site configuration. See `src/commerce/checkout-session.ts` for
 * the Price verification this route relies on before creating a Session.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function jsonError(op: string, requestId: string, outcome: string, status: number, body: Record<string, unknown>) {
  logCommerceEvent({ requestId, op, outcome, status });
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const op = "checkout.create";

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

  const validation = validateCheckoutRequestBody(rawBody);
  if (!validation.ok) {
    return jsonError(op, requestId, "invalidRequest", 400, { error: "invalidRequest" });
  }

  const { albumSlug, formatId } = validation.data;
  logCommerceEvent({ requestId, op, outcome: "accepted", albumSlug, formatId });

  const lookup = await getTrustedCommerceFormat(albumSlug, formatId);
  if (!lookup.ok) {
    if (lookup.reason === "albumNotFound" || lookup.reason === "formatNotFound") {
      return jsonError(op, requestId, "notFound", 404, { error: "notFound" });
    }
    if (lookup.reason === "sanityUnconfigured") {
      return jsonError(op, requestId, "unavailable", 503, { error: "unavailable" });
    }
    // "notReady" covers disabled, unconfigured, physical, and unverified formats.
    return jsonError(op, requestId, "notReady", 409, { error: "notReady" });
  }

  logCommerceEvent({ requestId, op, outcome: "lookupPassed", albumSlug, formatId });

  const canonicalOrigin = getCanonicalOrigin();
  if (!canonicalOrigin) {
    return jsonError(op, requestId, "unavailable", 503, { error: "unavailable" });
  }

  const idempotencyKey = buildCheckoutIdempotencyKey(clientKey, albumSlug, formatId);
  const session = await createTestCheckoutSession(lookup.lookup, canonicalOrigin, idempotencyKey);
  if (!session.ok) {
    if (session.reason === "stripeUnavailable") {
      return jsonError(op, requestId, "stripeUnavailable", 503, { error: "stripeUnavailable" });
    }
    return jsonError(op, requestId, "stripeFailure", 502, { error: "stripeFailure" });
  }

  logCommerceEvent({ requestId, op, outcome: "sessionCreated", albumSlug, formatId, status: 200 });

  return NextResponse.json({ url: session.url }, { status: 200, headers: NO_STORE_HEADERS });
}
