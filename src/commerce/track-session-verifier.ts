import "server-only";

import { CommerceConfigError } from "./errors";
import { getStripeClient } from "./stripe";
import { classifyStripeError } from "./stripe-errors";
import { getTrustedAlbumTrackCommerce } from "./track-lookup";
import { MAX_TRACK_SELECTION } from "./track-validation";

/**
 * Guarded verification of an individual-track Checkout Session, for
 * `/purchase/success` and the Stripe webhook.
 *
 * Returns a sanitized domain outcome only — never a raw Stripe Session, never
 * a Stripe Price ID, and never anything about the private R2 audio objects.
 * It authorizes nothing: per-track download fulfillment is Phase 11C, and
 * this module deliberately has no dependency on R2 or presigning.
 *
 * ## Historical Price policy for tracks
 *
 * The full-album policy ("Policy B" — see `./session-verifier.ts`) trusts a
 * genuinely paid Session on its own authority for *what it charged*, and
 * re-asks the current-state question only at fulfillment time. Tracks need
 * one thing more: to show a receipt, each line item must be attributed to a
 * specific track, and that attribution runs through the Stripe Price ID.
 *
 * The content model stores exactly ONE Price ID per track, with no history
 * array. So when a track's Price is replaced, the old Price ID stops mapping
 * to anything in current content. This is a real limitation, not a solved
 * problem. The bounded approach taken here, in order:
 *
 * 1. **Current mapping.** A line item's Price ID that matches a track's
 *    configured Price ID identifies that track directly. This is the normal
 *    case and needs no fallback.
 * 2. **Positional fallback.** If a Price ID is unknown to current content,
 *    the Session's `trackIds` metadata is consulted. Both the metadata list
 *    and the line-item order were written by this server at Session creation,
 *    in album order, and Stripe preserves line-item order — so aligning them
 *    by index recovers the original identity. It is used only when the
 *    metadata is complete and its length matches the line-item count exactly.
 * 3. **Refusal.** Anything else yields `unknownPrice`. An old Price with no
 *    trustworthy path back to a track is not guessed at.
 *
 * The consequence worth stating plainly: a Session created before this phase
 * shipped, or one whose metadata had to omit an oversized ID list, will fail
 * to attribute a changed Price. Those purchases verify as legitimate but
 * cannot be itemized, and the verifier reports that rather than inventing a
 * track name.
 */

const CHECKOUT_SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]+$/;

/** One purchased track, safe to render. Carries no private R2 information. */
export interface PurchasedTrack {
  trackId: string;
  title: string;
  trackNumber: number;
  /** Minor currency units, as finalized by Stripe. */
  amountSubtotal: number;
  currency: string;
  /** True when identity came from the positional metadata fallback, not a current Price. */
  historicalPrice: boolean;
}

export type TrackSessionVerificationOutcome =
  | {
      outcome: "validPaidTracks";
      albumSlug: string;
      tracks: PurchasedTrack[];
      amountTotal: number;
      currency: string;
    }
  | { outcome: "validUnpaidTracks"; albumSlug: string; trackCount: number }
  | { outcome: "expired"; albumSlug: string }
  | { outcome: "invalidSessionId" }
  | { outcome: "notFound" }
  | { outcome: "wrongPurchaseKind" }
  | { outcome: "metadataMismatch" }
  | { outcome: "unknownPrice" }
  | { outcome: "duplicateLineItem" }
  | { outcome: "invalidQuantity" }
  | { outcome: "lineItemMismatch" }
  | { outcome: "mixedCurrency" }
  | { outcome: "amountMismatch" }
  | { outcome: "wrongMode" }
  | { outcome: "liveModeRejected" }
  | { outcome: "stripeUnavailable" };

export function isValidCheckoutSessionId(value: string): boolean {
  return CHECKOUT_SESSION_ID_PATTERN.test(value);
}

export async function verifyTrackCheckoutSession(
  sessionId: string,
): Promise<TrackSessionVerificationOutcome> {
  if (!isValidCheckoutSessionId(sessionId)) {
    return { outcome: "invalidSessionId" };
  }

  let client;
  try {
    client = getStripeClient();
  } catch (error) {
    if (error instanceof CommerceConfigError) {
      return { outcome: "stripeUnavailable" };
    }
    throw error;
  }

  let session;
  try {
    session = await client.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items", "line_items.data.price"],
    });
  } catch (error) {
    // A nonexistent/malformed Session ID is permanent; anything else is
    // treated as transient so the webhook can ask Stripe to retry.
    return {
      outcome: classifyStripeError(error) === "invalidRequest" ? "notFound" : "stripeUnavailable",
    };
  }

  if (session.livemode) {
    return { outcome: "liveModeRejected" };
  }
  if (session.mode !== "payment") {
    return { outcome: "wrongMode" };
  }

  // The purchase kind is read from the SESSION retrieved from Stripe with our
  // own secret key — never from an event payload or a query parameter.
  if (session.metadata?.purchaseKind !== "tracks") {
    return { outcome: "wrongPurchaseKind" };
  }

  const albumSlug = session.metadata?.albumSlug;
  if (!albumSlug) {
    return { outcome: "metadataMismatch" };
  }

  const lineItems = session.line_items?.data ?? [];
  if (lineItems.length === 0 || lineItems.length > MAX_TRACK_SELECTION) {
    return { outcome: "lineItemMismatch" };
  }

  const declaredCount = Number(session.metadata?.trackCount);
  if (!Number.isSafeInteger(declaredCount) || declaredCount !== lineItems.length) {
    return { outcome: "metadataMismatch" };
  }

  // Quantities, duplicate Prices, and currency consistency are all checked
  // before any content lookup, so a malformed Session costs no Sanity read.
  const seenPriceIds = new Set<string>();
  const currencies = new Set<string>();
  for (const item of lineItems) {
    if (item.quantity !== 1) {
      return { outcome: "invalidQuantity" };
    }
    const price = typeof item.price === "string" ? null : item.price;
    if (!price?.id) {
      return { outcome: "lineItemMismatch" };
    }
    if (price.recurring) {
      return { outcome: "lineItemMismatch" };
    }
    if (seenPriceIds.has(price.id)) {
      return { outcome: "duplicateLineItem" };
    }
    seenPriceIds.add(price.id);
    currencies.add(price.currency);
  }

  if (currencies.size !== 1 || (session.currency && !currencies.has(session.currency))) {
    return { outcome: "mixedCurrency" };
  }

  if (session.status === "expired") {
    return { outcome: "expired", albumSlug };
  }

  if (session.payment_status !== "paid") {
    return { outcome: "validUnpaidTracks", albumSlug, trackCount: lineItems.length };
  }

  // Stripe's own finalized totals must account for the line items it lists.
  // Tax automation, shipping, and promotion codes are all disabled for this
  // Session, so the subtotal and total must agree as well — a difference
  // means the Session is not the one this code created.
  const itemsTotal = lineItems.reduce((sum, item) => sum + (item.amount_subtotal ?? 0), 0);
  if (
    session.amount_total == null ||
    session.amount_subtotal == null ||
    itemsTotal !== session.amount_subtotal ||
    session.amount_total !== session.amount_subtotal
  ) {
    return { outcome: "amountMismatch" };
  }

  // --- Attribution (only for a paid Session) -------------------------------
  const albumTracks = await getTrustedAlbumTrackCommerce(albumSlug);
  if (!albumTracks.ok) {
    // An album that has since been unpublished, or an unconfigured CMS, is
    // not a reason to call a genuinely paid Session invalid — but it does
    // mean this purchase cannot be itemized right now.
    return { outcome: albumTracks.reason === "albumNotFound" ? "metadataMismatch" : "stripeUnavailable" };
  }

  const byPriceId = new Map(
    albumTracks.tracks
      .filter((track) => track.price?.priceId)
      .map((track) => [track.price!.priceId, track]),
  );
  const byTrackId = new Map(albumTracks.tracks.map((track) => [track.trackId, track]));

  const metadataTrackIds =
    session.metadata?.trackIdsComplete === "true" && session.metadata?.trackIds
      ? session.metadata.trackIds.split(",")
      : null;
  const fallbackUsable = metadataTrackIds !== null && metadataTrackIds.length === lineItems.length;

  const tracks: PurchasedTrack[] = [];
  for (const [index, item] of lineItems.entries()) {
    const price = typeof item.price === "string" ? null : item.price;
    const current = price?.id ? byPriceId.get(price.id) : undefined;

    // Step 1: the Price is still the one configured for a track.
    // Step 2: it is not, so fall back to the server-authored positional
    // metadata — see the historical-Price policy above.
    const historical = !current;
    const track = current ?? (fallbackUsable ? byTrackId.get(metadataTrackIds[index]) : undefined);

    if (!track) {
      return { outcome: "unknownPrice" };
    }

    tracks.push({
      trackId: track.trackId,
      title: track.title,
      trackNumber: track.trackNumber,
      amountSubtotal: item.amount_subtotal ?? 0,
      currency: session.currency ?? [...currencies][0],
      historicalPrice: historical,
    });
  }

  return {
    outcome: "validPaidTracks",
    albumSlug,
    tracks,
    amountTotal: session.amount_total,
    currency: session.currency ?? [...currencies][0],
  };
}
