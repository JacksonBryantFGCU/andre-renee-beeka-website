import { NextResponse, type NextRequest } from "next/server";

import { authorizeDigitalDownload, type DownloadAuthorizationFailureReason } from "@/commerce/download-authorization";
import { validateDownloadRequestBody } from "@/commerce/download-request";
import { isAllowedOrigin } from "@/commerce/origin";
import { createPresignedDownloadUrl } from "@/commerce/r2";

/**
 * Issues a short-lived, presigned R2 download URL for a verified paid
 * Checkout Session.
 *
 * Accepts exactly `{ sessionId }` from the browser. Every other value that
 * determines the response — the object key, filename, content type, and
 * expiration — is resolved server-side by `authorizeDigitalDownload`
 * (Phase 7D fulfillment authorization, itself independent of and never
 * trusting the success page's earlier verification) and the application's
 * existing presign helpers. The browser cannot choose an expiration or
 * supply an object key.
 *
 * POST-only and JSON-body-only by design — a GET endpoint with the Session
 * ID in the URL would leak through browser history, proxy logs, and
 * Referer headers.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function devLog(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") {
    console.log("[api/download]", ...args);
  }
}

function statusForAuthorizationFailure(reason: DownloadAuthorizationFailureReason): number {
  switch (reason) {
    case "invalidSessionId":
      return 400;
    case "sessionNotFound":
      return 404;
    case "stripeUnavailable":
    case "r2Unavailable":
      return 503;
    case "objectNotFound":
    case "objectForbidden":
    case "objectMetadataMismatch":
      return 503;
    default:
      // unpaid, expiredUnpaid, metadataMismatch, priceMismatch,
      // amountMismatch, currencyMismatch, lineItemMismatch,
      // liveModeRejected, albumUnavailable, formatUnavailable,
      // commerceDisabled, downloadDisabled — this specific Session cannot
      // be authorized for a download right now.
      return 409;
  }
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: "invalidContentType" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return NextResponse.json({ error: "invalidOrigin" }, { status: 403, headers: NO_STORE_HEADERS });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidJson" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const validation = validateDownloadRequestBody(rawBody);
  if (!validation.ok) {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const { sessionId } = validation.data;
  const authorization = await authorizeDigitalDownload(sessionId);
  if (!authorization.ok) {
    devLog("authorization denied", authorization.reason);
    return NextResponse.json(
      { error: "notAuthorized" },
      { status: statusForAuthorizationFailure(authorization.reason), headers: NO_STORE_HEADERS },
    );
  }

  devLog("authorization granted");

  const presign = await createPresignedDownloadUrl({
    objectKey: authorization.objectKey,
    filename: authorization.downloadFilename,
    contentType: authorization.contentType,
  });

  if (!presign.ok) {
    devLog("presign failed", presign.reason);
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: NO_STORE_HEADERS });
  }

  devLog("presign generated", "expiresInSeconds", presign.expiresInSeconds);

  return NextResponse.json(
    {
      downloadUrl: presign.url,
      expiresAt: presign.expiresAt.toISOString(),
      filename: authorization.downloadFilename,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
