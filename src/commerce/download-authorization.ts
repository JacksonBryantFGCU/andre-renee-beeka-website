import "server-only";

import { getObjectMetadata } from "./r2";
import { getTrustedCommerceFormat } from "./lookup";
import { isValidCheckoutSessionId, verifyCheckoutSession } from "./session-verifier";
import { MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES } from "./validation";

/**
 * Server-only fulfillment authorization: the single gate a short-lived R2
 * download link may be generated behind.
 *
 * Deliberately does not trust any prior verification (the success page's,
 * or an earlier call to this same function) — every call re-verifies the
 * Checkout Session against Stripe and re-resolves the trusted Sanity
 * commerce record from scratch. This is the V1 entitlement model: the
 * *paid Stripe Session itself* is the entitlement, not a database row. See
 * the README "V1 Session-based entitlement model" section for what that
 * does and does not guarantee — notably, the same valid paid Session can
 * authorize more than one short-lived link.
 */

export type DownloadAuthorizationFailureReason =
  | "invalidSessionId"
  | "sessionNotFound"
  | "unpaid"
  | "expiredUnpaid"
  | "metadataMismatch"
  | "priceMismatch"
  | "amountMismatch"
  | "currencyMismatch"
  | "lineItemMismatch"
  | "liveModeRejected"
  | "albumUnavailable"
  | "formatUnavailable"
  | "commerceDisabled"
  | "downloadDisabled"
  | "objectNotFound"
  | "objectForbidden"
  | "objectMetadataMismatch"
  | "stripeUnavailable"
  | "r2Unavailable";

/**
 * Server-only fulfillment data for immediate use by the caller (presign
 * generation). Never serialize this directly to a Client Component or an
 * HTTP response — the caller must turn it into a presigned URL first.
 */
export type DownloadAuthorizationResult =
  | {
      ok: true;
      albumSlug: string;
      formatId: string;
      objectKey: string;
      downloadFilename: string;
      contentType: string;
    }
  | { ok: false; reason: DownloadAuthorizationFailureReason };

export async function authorizeDigitalDownload(sessionId: string): Promise<DownloadAuthorizationResult> {
  if (!isValidCheckoutSessionId(sessionId)) {
    return { ok: false, reason: "invalidSessionId" };
  }

  const sessionResult = await verifyCheckoutSession(sessionId);
  switch (sessionResult.outcome) {
    case "invalidSessionId":
      return { ok: false, reason: "invalidSessionId" };
    case "notFound":
      return { ok: false, reason: "sessionNotFound" };
    case "stripeUnavailable":
      return { ok: false, reason: "stripeUnavailable" };
    case "liveModeRejected":
      return { ok: false, reason: "liveModeRejected" };
    case "metadataMismatch":
    case "wrongMode":
      return { ok: false, reason: "metadataMismatch" };
    case "priceMismatch":
      return { ok: false, reason: "priceMismatch" };
    case "amountMismatch":
      return { ok: false, reason: "amountMismatch" };
    case "currencyMismatch":
      return { ok: false, reason: "currencyMismatch" };
    case "lineItemMismatch":
      return { ok: false, reason: "lineItemMismatch" };
    case "expired":
      return { ok: false, reason: "expiredUnpaid" };
    case "validUnpaid":
      return { ok: false, reason: "unpaid" };
    case "validPaid":
      break; // fall through to fulfillment-side checks below
  }

  // Independent, fresh re-resolution of the trusted commerce record — never
  // reuses whatever `verifyCheckoutSession` looked up internally. Only a
  // `testReady` format resolves `ok: true` here, which already guarantees
  // digital + commerce enabled + download enabled + a shape-valid Price and
  // fulfillment record (see `src/commerce/readiness.ts`).
  const lookup = await getTrustedCommerceFormat(sessionResult.albumSlug, sessionResult.formatId);
  if (!lookup.ok) {
    if (lookup.reason === "albumNotFound") return { ok: false, reason: "albumUnavailable" };
    if (lookup.reason === "formatNotFound") return { ok: false, reason: "formatUnavailable" };
    if (lookup.reason === "sanityUnconfigured") return { ok: false, reason: "albumUnavailable" };
    // reason === "notReady"
    if (lookup.readinessReason === "notDigital") return { ok: false, reason: "formatUnavailable" };
    if (lookup.readinessReason === "commerceDisabled") return { ok: false, reason: "commerceDisabled" };
    if (lookup.readinessReason === "downloadDisabled") return { ok: false, reason: "downloadDisabled" };
    return { ok: false, reason: "downloadDisabled" };
  }

  const { lookup: trusted } = lookup;
  const fulfillment = trusted.fulfillment;
  if (!trusted.price || !fulfillment || !fulfillment.downloadEnabled) {
    return { ok: false, reason: "downloadDisabled" };
  }

  // Historical-Price policy (Policy B — see README "Historical Price
  // policy"): deliberately no comparison of `sessionResult.amountTotal`/
  // `currency` against the *current* trusted price here. What was actually
  // charged was already confirmed internally consistent by
  // `verifyCheckoutSession` against Stripe's own record of the Session; a
  // Session paid before a later Sanity price change must not be locked out
  // of a redownload just because today's price differs. What *is* required,
  // fresh on every call, is that the album/format still permits digital
  // fulfillment right now (`getTrustedCommerceFormat` above, re-run from
  // scratch) and that the R2 object it currently points at is real and
  // matches its own current configuration (checked below).

  const metadata = await getObjectMetadata(fulfillment.objectKey);
  if (!metadata.ok) {
    if (metadata.category === "notFound") return { ok: false, reason: "objectNotFound" };
    if (metadata.category === "forbidden") return { ok: false, reason: "objectForbidden" };
    return { ok: false, reason: "r2Unavailable" };
  }

  if (metadata.contentType && metadata.contentType.toLowerCase() !== fulfillment.contentType.toLowerCase()) {
    return { ok: false, reason: "objectMetadataMismatch" };
  }
  if (
    fulfillment.approxFileSizeBytes !== undefined &&
    metadata.contentLength !== undefined &&
    metadata.contentLength !== fulfillment.approxFileSizeBytes
  ) {
    return { ok: false, reason: "objectMetadataMismatch" };
  }
  // R2 object integrity backstop (Phase 7E — see README "R2 object
  // integrity policy"): a zero-byte or implausibly large object almost
  // certainly indicates the object key points at the wrong file, not a
  // real album. Reject rather than deliver something broken.
  if (metadata.contentLength !== undefined) {
    if (metadata.contentLength <= 0) return { ok: false, reason: "objectMetadataMismatch" };
    if (metadata.contentLength > MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES) {
      return { ok: false, reason: "objectMetadataMismatch" };
    }
  }

  return {
    ok: true,
    albumSlug: trusted.albumSlug,
    formatId: trusted.formatId,
    objectKey: fulfillment.objectKey,
    downloadFilename: fulfillment.downloadFilename,
    contentType: fulfillment.contentType,
  };
}
