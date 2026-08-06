import { NextResponse, type NextRequest } from "next/server";

import { authorizeDigitalDownload, type DownloadAuthorizationFailureReason } from "@/commerce/download-authorization";
import { validateDownloadRequestBody } from "@/commerce/download-request";
import { generateRequestId, logCommerceEvent } from "@/commerce/log";
import { isAllowedOrigin } from "@/commerce/origin";
import { checkRateLimit, DOWNLOAD_RATE_LIMIT, getClientIdentifier } from "@/commerce/rate-limit";
import { createPresignedDownloadUrl } from "@/commerce/r2";
import { isContentLengthTooLarge, MAX_JSON_BODY_BYTES } from "@/commerce/request-limits";

/**
 * Issues a short-lived, presigned R2 download URL for a verified paid
 * Checkout Session.
 *
 * Accepts exactly `{ sessionId }` from the browser. Every other value that
 * determines the response — the object key, filename, content type, and
 * expiration — is resolved server-side by `authorizeDigitalDownload`
 * (independent of, and never trusting, the success page's earlier
 * verification) and the application's existing presign helpers. The
 * browser cannot choose an expiration or supply an object key.
 *
 * POST-only and JSON-body-only by design — a GET endpoint with the Session
 * ID in the URL would leak through browser history, proxy logs, and
 * Referer headers.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const op = "download.authorize";

function jsonError(requestId: string, outcome: string, status: number, body: Record<string, unknown>) {
  logCommerceEvent({ requestId, op, outcome, status });
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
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
  const requestId = generateRequestId();

  if (isContentLengthTooLarge(request, MAX_JSON_BODY_BYTES)) {
    return jsonError(requestId, "bodyTooLarge", 413, { error: "bodyTooLarge" });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError(requestId, "invalidContentType", 400, { error: "invalidContentType" });
  }

  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return jsonError(requestId, "invalidOrigin", 403, { error: "invalidOrigin" });
  }

  const clientKey = getClientIdentifier(request, "download");
  const rateLimit = checkRateLimit(clientKey, DOWNLOAD_RATE_LIMIT);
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
    return jsonError(requestId, "invalidJson", 400, { error: "invalidJson" });
  }

  const validation = validateDownloadRequestBody(rawBody);
  if (!validation.ok) {
    return jsonError(requestId, "invalidRequest", 400, { error: "invalidRequest" });
  }

  const { sessionId } = validation.data;
  const authorization = await authorizeDigitalDownload(sessionId);
  if (!authorization.ok) {
    return jsonError(requestId, authorization.reason, statusForAuthorizationFailure(authorization.reason), {
      error: "notAuthorized",
    });
  }

  logCommerceEvent({
    requestId,
    op,
    outcome: "authorized",
    sessionId,
    albumSlug: authorization.albumSlug,
    formatId: authorization.formatId,
  });

  const presign = await createPresignedDownloadUrl({
    objectKey: authorization.objectKey,
    filename: authorization.downloadFilename,
    contentType: authorization.contentType,
  });

  if (!presign.ok) {
    return jsonError(requestId, "presignFailed", 503, { error: "unavailable" });
  }

  logCommerceEvent({ requestId, op, outcome: "presigned", sessionId, status: 200 });

  return NextResponse.json(
    {
      downloadUrl: presign.url,
      expiresAt: presign.expiresAt.toISOString(),
      filename: authorization.downloadFilename,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
