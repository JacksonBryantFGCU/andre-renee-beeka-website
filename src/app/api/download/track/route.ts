import { NextResponse, type NextRequest } from "next/server";

import { generateRequestId, logCommerceEvent } from "@/commerce/log";
import { isAllowedOrigin } from "@/commerce/origin";
import { createPresignedDownloadUrl } from "@/commerce/r2";
import { checkRateLimit, getClientIdentifier, TRACK_DOWNLOAD_RATE_LIMIT } from "@/commerce/rate-limit";
import { isContentLengthTooLarge, MAX_JSON_BODY_BYTES } from "@/commerce/request-limits";
import {
  authorizePurchasedTrackDownload,
  type TrackDownloadFailureReason,
} from "@/commerce/track-download-authorization";
import { validateTrackDownloadRequestBody } from "@/commerce/track-download-request";

/**
 * Issues a short-lived presigned R2 URL for ONE track from a verified paid
 * track-purchase Session.
 *
 * Accepts exactly `{ sessionId, trackId }`. Neither value is trusted as
 * authorization: the Session is re-verified against Stripe and the track must
 * appear in its finalized line items (see
 * `src/commerce/track-download-authorization.ts`). The object key, filename,
 * content type, and expiration are all resolved server-side — the browser can
 * choose none of them.
 *
 * Kept separate from `/api/download` (the full-album ZIP route) so neither
 * purchase kind can reach the other's files, and so the album path is
 * untouched by this phase.
 *
 * POST-only and JSON-only by design: a GET with the Session ID in the URL
 * would leak through browser history, proxy logs, and Referer headers.
 */
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const op = "download.track.authorize";

function jsonError(requestId: string, outcome: string, status: number, body: Record<string, unknown>) {
  logCommerceEvent({ requestId, op, outcome, status });
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

function statusForFailure(reason: TrackDownloadFailureReason): number {
  switch (reason) {
    case "invalidSessionId":
    case "invalidTrackId":
      return 400;
    case "sessionNotFound":
    case "trackNotPurchased":
      // Deliberately the same status and body as each other: a caller probing
      // track IDs learns nothing about which ones exist on the album.
      return 404;
    case "stripeUnavailable":
    case "r2Unavailable":
      return 502;
    case "objectNotFound":
    case "objectForbidden":
    case "objectMetadataMismatch":
    case "albumUnavailable":
      return 503;
    default:
      // unpaid, expiredUnpaid, wrongPurchaseKind, sessionUnverifiable,
      // trackUnavailable, downloadDisabled, unverifiedCommerce,
      // fulfillmentMisconfigured — a real Session, but this track cannot be
      // delivered right now.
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

  // Its own scope: per-track links are legitimately requested more often than
  // a single album ZIP, and neither budget should exhaust the other.
  const clientKey = getClientIdentifier(request, "download:track");
  const rateLimit = checkRateLimit(clientKey, TRACK_DOWNLOAD_RATE_LIMIT);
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

  const validation = validateTrackDownloadRequestBody(rawBody);
  if (!validation.ok) {
    return jsonError(requestId, "invalidRequest", 400, { error: "invalidRequest" });
  }

  const { sessionId, trackId } = validation.data;
  const authorization = await authorizePurchasedTrackDownload(sessionId, trackId);

  if (!authorization.ok) {
    // The sanitized reason is logged for operators; the caller gets one
    // opaque error so probing cannot map out content or purchase state.
    return jsonError(requestId, authorization.reason, statusForFailure(authorization.reason), {
      error: "notAuthorized",
    });
  }

  logCommerceEvent({
    requestId,
    op,
    outcome: "authorized",
    sessionId,
    albumSlug: authorization.albumSlug,
    // The track ID is a public, stable content identifier — not a secret,
    // and the same one already rendered on the success page.
    formatId: `track:${authorization.trackId}`,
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

  // Only the temporary URL and the public-safe filename. No object key, no
  // Stripe identifier, no metadata, no Session detail. The URL itself is
  // never logged.
  return NextResponse.json(
    {
      ok: true,
      url: presign.url,
      filename: authorization.downloadFilename,
      expiresInSeconds: presign.expiresInSeconds,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
