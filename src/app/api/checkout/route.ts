import { NextResponse, type NextRequest } from "next/server";

import { createTestCheckoutSession } from "@/commerce/checkout-session";
import { validateCheckoutRequestBody } from "@/commerce/checkout-request";
import { getTrustedCommerceFormat } from "@/commerce/lookup";
import { getCanonicalOrigin, isAllowedOrigin } from "@/commerce/origin";

/**
 * Creates a test-mode Stripe-hosted Checkout Session for a `testReady`
 * digital format.
 *
 * Accepts exactly `{ albumSlug, formatId }` from the browser — every other
 * value that ends up in the Checkout Session (Price, amount, currency,
 * success/cancel URL) is resolved server-side from the trusted commerce
 * lookup and site configuration. See `src/commerce/checkout-session.ts` for
 * the Price verification this route relies on before creating a Session.
 *
 * No webhook, fulfillment, or download route exists yet (Phase 7D).
 */

function devLog(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") {
    console.log("[api/checkout]", ...args);
  }
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: "invalidContentType" }, { status: 400 });
  }

  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return NextResponse.json({ error: "invalidOrigin" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidJson" }, { status: 400 });
  }

  const validation = validateCheckoutRequestBody(rawBody);
  if (!validation.ok) {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  devLog("request accepted");

  const { albumSlug, formatId } = validation.data;
  const lookup = await getTrustedCommerceFormat(albumSlug, formatId);
  if (!lookup.ok) {
    devLog("trusted lookup failed", lookup.reason);
    if (lookup.reason === "albumNotFound" || lookup.reason === "formatNotFound") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (lookup.reason === "sanityUnconfigured") {
      return NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
    // "notReady" covers disabled, unconfigured, physical, and unverified formats.
    return NextResponse.json({ error: "notReady" }, { status: 409 });
  }

  devLog("trusted lookup passed");

  const canonicalOrigin = getCanonicalOrigin();
  if (!canonicalOrigin) {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  const session = await createTestCheckoutSession(lookup.lookup, canonicalOrigin);
  if (!session.ok) {
    devLog("checkout session failed", session.reason);
    if (session.reason === "stripeUnavailable") {
      return NextResponse.json({ error: "stripeUnavailable" }, { status: 503 });
    }
    return NextResponse.json({ error: "stripeFailure" }, { status: 502 });
  }

  devLog("price verification passed");
  devLog("session created");

  return NextResponse.json({ url: session.url }, { status: 200 });
}
