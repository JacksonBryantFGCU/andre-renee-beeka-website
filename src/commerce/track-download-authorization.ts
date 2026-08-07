import "server-only";

import { getObjectMetadata } from "./r2";
import { isValidCheckoutSessionId } from "./session-verifier";
import { getTrustedAlbumTrackCommerce } from "./track-lookup";
import { verifyTrackCheckoutSession } from "./track-session-verifier";
import {
  expectedTrackObjectPrefix,
  isExpectedTrackExtension,
  isSupportedPaidTrackAudioType,
  isValidTrackFileSize,
  isValidTrackId,
  MAX_REASONABLE_TRACK_OBJECT_BYTES,
} from "./track-validation";
import { isSafeDownloadFilename, isValidObjectKey } from "./validation";

/**
 * Server-only fulfillment authorization for ONE purchased individual track —
 * the single gate a short-lived per-track R2 link may be generated behind.
 *
 * Like its full-album counterpart (`./download-authorization.ts`) it trusts
 * no prior verification, including its own earlier calls and the success
 * page's: every call re-verifies the Session against Stripe and re-resolves
 * the current trusted track configuration from published content. The V1
 * entitlement is the *paid Stripe Session itself* — there is no order
 * database, no account, and no durable local record.
 *
 * ## Two independent questions
 *
 * This function deliberately separates them, because they have different
 * answers over time:
 *
 * 1. **What was paid for?** Answered by `verifyTrackCheckoutSession`, from
 *    Stripe's finalized line items. Reused rather than reimplemented, so
 *    there is exactly one interpretation of a track purchase in the codebase
 *    (the Phase 11B historical-Price policy included). A purchase does not
 *    stop being a purchase because content changed afterwards.
 * 2. **Can it be delivered right now?** Answered fresh from Sanity plus an
 *    R2 HEAD. This is current state, and it can legitimately become "no".
 *
 * ## Current-fulfillment policy (Phase 11C)
 *
 * Does NOT block a past purchase:
 * - the track's display **Price changed** (entitlement came from the finalized
 *   line items, not today's price);
 * - the track was **retitled** (identity is the stable ID);
 * - the album was **reordered** (likewise);
 * - **individual sale was switched off** — that stops NEW checkouts, and it
 *   would be wrong to retroactively confiscate something already bought.
 *   This is why the lookup here is `getTrustedAlbumTrackCommerce` and not
 *   `getTrustedTrackCommerce`, whose `testReady` requirement includes
 *   `individualSaleEnabled`.
 *
 * Does block, failing closed:
 * - **download disabled** — an explicit instruction to stop delivering;
 * - the **track ID changed or the track was removed** — nothing can be
 *   safely matched, and guessing would risk delivering the wrong recording;
 * - **missing or invalid private audio configuration**;
 * - **commerce verification withdrawn** — that flag means a maintainer
 *   confirmed this Price maps to this file. Once withdrawn, the mapping is
 *   in doubt, and handing a paying customer the wrong recording is worse
 *   than a calm "temporarily unavailable, contact us". The success page says
 *   exactly that and never claims the payment did not happen;
 * - the **R2 object is missing** or fails its metadata checks. A replaced
 *   object is allowed only if it still matches the current configuration.
 */

export type TrackDownloadFailureReason =
  | "invalidSessionId"
  | "invalidTrackId"
  | "sessionNotFound"
  | "unpaid"
  | "expiredUnpaid"
  | "wrongPurchaseKind"
  | "sessionUnverifiable"
  | "trackNotPurchased"
  | "albumUnavailable"
  | "trackUnavailable"
  | "downloadDisabled"
  | "unverifiedCommerce"
  | "fulfillmentMisconfigured"
  | "objectNotFound"
  | "objectForbidden"
  | "objectMetadataMismatch"
  | "stripeUnavailable"
  | "r2Unavailable";

/**
 * Server-only fulfillment data for immediate use by the caller (presign
 * generation). Never serialize this to a Client Component or an HTTP
 * response — the caller must turn it into a presigned URL first, and return
 * only the URL and the public-safe filename.
 */
export type TrackDownloadAuthorizationResult =
  | {
      ok: true;
      albumSlug: string;
      trackId: string;
      objectKey: string;
      downloadFilename: string;
      contentType: string;
    }
  | { ok: false; reason: TrackDownloadFailureReason };

export async function authorizePurchasedTrackDownload(
  sessionId: string,
  requestedTrackId: string,
): Promise<TrackDownloadAuthorizationResult> {
  if (!isValidCheckoutSessionId(sessionId)) {
    return { ok: false, reason: "invalidSessionId" };
  }
  if (!isValidTrackId(requestedTrackId)) {
    return { ok: false, reason: "invalidTrackId" };
  }

  // --- 1. What was paid for? ----------------------------------------------
  const session = await verifyTrackCheckoutSession(sessionId);
  switch (session.outcome) {
    case "validPaidTracks":
      break; // fall through to fulfillment-side checks
    case "invalidSessionId":
      return { ok: false, reason: "invalidSessionId" };
    case "notFound":
      return { ok: false, reason: "sessionNotFound" };
    case "stripeUnavailable":
      return { ok: false, reason: "stripeUnavailable" };
    case "validUnpaidTracks":
      return { ok: false, reason: "unpaid" };
    case "expired":
      return { ok: false, reason: "expiredUnpaid" };
    case "wrongPurchaseKind":
    case "wrongMode":
      // A full-album Session reaching the track endpoint lands here, and is
      // refused: album ZIPs are only ever released by `/api/download`.
      return { ok: false, reason: "wrongPurchaseKind" };
    default:
      // liveModeRejected, metadataMismatch, unknownPrice, duplicateLineItem,
      // invalidQuantity, lineItemMismatch, mixedCurrency, amountMismatch —
      // the Session cannot be trusted to say what was bought.
      return { ok: false, reason: "sessionUnverifiable" };
  }

  // Entitlement: the requested track must be one Stripe confirms was paid
  // for in THIS Session. A track the customer did not buy — or one from
  // another album — is simply not in this list.
  const purchased = session.tracks.find((track) => track.trackId === requestedTrackId);
  if (!purchased) {
    return { ok: false, reason: "trackNotPurchased" };
  }

  // --- 2. Can it be delivered right now? ----------------------------------
  const album = await getTrustedAlbumTrackCommerce(session.albumSlug);
  if (!album.ok) {
    return { ok: false, reason: "albumUnavailable" };
  }

  const current = album.tracks.find((track) => track.trackId === requestedTrackId);
  if (!current) {
    // The stable ID changed or the track was removed — nothing safe to serve.
    return { ok: false, reason: "trackUnavailable" };
  }

  const audio = current.audio;
  if (!audio) {
    return { ok: false, reason: "fulfillmentMisconfigured" };
  }
  if (!audio.downloadEnabled) {
    return { ok: false, reason: "downloadDisabled" };
  }
  if (current.verificationStatus !== "verified") {
    return { ok: false, reason: "unverifiedCommerce" };
  }

  // Re-validate the stored configuration itself, not just its presence: a
  // document edited after purchase could carry an unsafe key or a filename
  // that no longer matches its declared type.
  if (
    !isValidObjectKey(audio.objectKey) ||
    !isSafeDownloadFilename(audio.downloadFilename) ||
    !isSupportedPaidTrackAudioType(audio.contentType) ||
    !isExpectedTrackExtension(audio.downloadFilename, audio.contentType)
  ) {
    return { ok: false, reason: "fulfillmentMisconfigured" };
  }

  // Containment: the object must live under this album's own track prefix.
  // Combined with the paid-audio-type check above, a track purchase cannot
  // reach the full-album ZIP even if a key were mistyped to point at it.
  if (!audio.objectKey.startsWith(expectedTrackObjectPrefix(album.albumSlug))) {
    return { ok: false, reason: "fulfillmentMisconfigured" };
  }

  // --- 3. Does the object actually exist, and match? ----------------------
  const metadata = await getObjectMetadata(audio.objectKey);
  if (!metadata.ok) {
    if (metadata.category === "notFound") return { ok: false, reason: "objectNotFound" };
    if (metadata.category === "forbidden") return { ok: false, reason: "objectForbidden" };
    return { ok: false, reason: "r2Unavailable" };
  }

  if (
    metadata.contentType &&
    metadata.contentType.toLowerCase() !== audio.contentType.toLowerCase()
  ) {
    return { ok: false, reason: "objectMetadataMismatch" };
  }
  if (
    audio.approxFileSizeBytes !== undefined &&
    metadata.contentLength !== undefined &&
    metadata.contentLength !== audio.approxFileSizeBytes
  ) {
    return { ok: false, reason: "objectMetadataMismatch" };
  }
  // A zero-byte or implausibly large object means the key points at the
  // wrong file. Deliver nothing rather than something broken. (ETag is
  // deliberately not treated as a checksum — for multipart uploads it is not
  // one, and R2 makes no cryptographic guarantee about it.)
  if (metadata.contentLength !== undefined) {
    if (metadata.contentLength <= 0) return { ok: false, reason: "objectMetadataMismatch" };
    if (!isValidTrackFileSize(metadata.contentLength)) {
      return { ok: false, reason: "objectMetadataMismatch" };
    }
    if (metadata.contentLength > MAX_REASONABLE_TRACK_OBJECT_BYTES) {
      return { ok: false, reason: "objectMetadataMismatch" };
    }
  }

  return {
    ok: true,
    albumSlug: album.albumSlug,
    trackId: current.trackId,
    objectKey: audio.objectKey,
    downloadFilename: audio.downloadFilename,
    contentType: audio.contentType,
  };
}
