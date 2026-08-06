import { CommerceConfigError } from "./errors";
import { verifyTrustedStripePrice, type PriceVerificationFailureDetail } from "./checkout-session-core";
import { buildTrackCancelUrl, buildSuccessUrl } from "./origin";
import { getStripeClient } from "./stripe-client";
import { classifyStripeError } from "./stripe-errors";
import type { TrustedTrackSelection } from "./track-types";
import { MAX_TRACK_SELECTION } from "./track-validation";

/**
 * Pure, CLI-safe core for multi-line individual-track Checkout.
 *
 * Mirrors `./checkout-session-core.ts` (the full-album flow) and deliberately
 * reuses its `verifyTrustedStripePrice` rather than reimplementing Price
 * checking — one definition of "this Stripe Price matches what our content
 * says" serves both purchase kinds. Like that module it does NOT
 * `import "server-only"`, so a diagnostic script can perform the read-only
 * verification half; route handlers import the guarded
 * `./track-checkout-session.ts` instead.
 *
 * Every value that reaches Stripe — Price IDs, quantities, line-item order,
 * success and cancel URLs, metadata — comes from the trusted selection the
 * server resolved from published content, never from the request. The browser
 * supplied only an album slug and a list of track IDs.
 */

/** Stripe's per-value metadata ceiling. Values longer than this are rejected by the API. */
const STRIPE_METADATA_VALUE_MAX = 500;

/**
 * Budget for the joined track-ID list, kept under Stripe's ceiling with
 * headroom. With realistic IDs (`t01`) 25 tracks occupy about 100 characters,
 * so this is generous; it exists so an album using long slug-style IDs
 * degrades gracefully instead of failing Session creation outright.
 */
const TRACK_IDS_METADATA_BUDGET = STRIPE_METADATA_VALUE_MAX - 50;

export type TrackPriceVerificationFailure =
  | { reason: "stripeUnavailable" }
  | { reason: "duplicatePriceReference"; trackId: string }
  | { reason: "priceInvalid"; trackId: string; detail: PriceVerificationFailureDetail };

export type TrackPriceVerificationResult =
  | { ok: true }
  | ({ ok: false } & TrackPriceVerificationFailure);

/**
 * Retrieves and verifies the Stripe Price behind every selected track.
 *
 * Sequential rather than concurrent: the selection is bounded at
 * `MAX_TRACK_SELECTION` (25) and these are read-only retrievals against a
 * small catalogue, so ordinary sequential calls stay well inside Stripe's
 * rate limits while keeping failure attribution simple — the first bad track
 * is named and the rest are not queried.
 *
 * Fails the ENTIRE selection on any problem. A track is never silently
 * dropped from a purchase: a customer who selected five tracks must either
 * buy those five or be told the purchase cannot proceed, never be charged for
 * four without noticing.
 *
 * Two tracks pointing at the same Stripe Price is rejected rather than
 * merged. It always means a content mistake (a copy-pasted Price ID), and the
 * alternatives are both wrong: charging twice for one Price misrepresents
 * what Stripe shows, and collapsing them would silently drop a track the
 * customer selected.
 */
export async function verifySelectedTrackPrices(
  selection: TrustedTrackSelection,
): Promise<TrackPriceVerificationResult> {
  let client;
  try {
    client = getStripeClient();
  } catch (error) {
    if (error instanceof CommerceConfigError) {
      return { ok: false, reason: "stripeUnavailable" };
    }
    throw error;
  }

  const seenPriceIds = new Set<string>();

  for (const track of selection.tracks) {
    const trustedPrice = track.price;
    // Unreachable for a `testReady` track, which requires a shape-valid
    // price — kept so this function is safe with any selection value.
    if (!trustedPrice) {
      return { ok: false, reason: "priceInvalid", trackId: track.trackId, detail: "notFound" };
    }

    if (seenPriceIds.has(trustedPrice.priceId)) {
      return { ok: false, reason: "duplicatePriceReference", trackId: track.trackId };
    }
    seenPriceIds.add(trustedPrice.priceId);

    const verification = await verifyTrustedStripePrice(client, trustedPrice);
    if (!verification.ok) {
      if (verification.reason === "stripeUnavailable") {
        return { ok: false, reason: "stripeUnavailable" };
      }
      return {
        ok: false,
        reason: "priceInvalid",
        trackId: track.trackId,
        detail: verification.detail,
      };
    }
  }

  return { ok: true };
}

export type TrackCheckoutSessionResult =
  | { ok: true; url: string }
  | ({ ok: false } & TrackPriceVerificationFailure)
  | { ok: false; reason: "stripeError" };

/**
 * Deterministic Stripe idempotency key for one track-purchase attempt.
 *
 * Follows the album key's reasoning (see `buildCheckoutIdempotencyKey`):
 * scoped by the privacy-conscious per-client hash so two customers buying the
 * same tracks never collide, and time-bucketed so only near-simultaneous
 * duplicates of the same request — a double click, an infra retry — collapse
 * into one Session, while a genuine later purchase creates a fresh one.
 *
 * The track component is **canonically sorted**, so selecting tracks in a
 * different order in the browser produces the same key: those are the same
 * purchase, and a double submission should collapse regardless of click
 * order. The purchase kind is part of the key so a track purchase can never
 * collide with a full-album purchase of the same album.
 *
 * The browser never supplies an idempotency key.
 */
export function buildTrackCheckoutIdempotencyKey(
  clientKey: string,
  albumSlug: string,
  selectedTrackIds: readonly string[],
): string {
  const canonicalTracks = [...selectedTrackIds].sort().join(",");
  const windowBucket = Math.floor(Date.now() / 10_000); // 10-second collapse window
  return `checkout:tracks:${clientKey}:${albumSlug}:${canonicalTracks}:${windowBucket}`;
}

/**
 * Safe Stripe Session metadata for a track purchase.
 *
 * Carries only what is already public or structural: the purchase kind, the
 * album slug (a public URL segment), the schema version, and the track count.
 * Never an R2 object key, a private filename, a content type, a file size, an
 * expected total, or a secret.
 *
 * `trackIds` is included only while the joined list fits Stripe's 500-char
 * per-value limit; beyond that it is omitted and `trackIdsComplete` says so.
 * The finalized line items retrieved from Stripe — not this metadata — are
 * authoritative for what was bought; the ID list is a server-authored
 * convenience that also underpins the historical-Price fallback described in
 * `./track-session-verifier.ts`.
 */
export function buildTrackSessionMetadata(
  selection: TrustedTrackSelection,
): Record<string, string> {
  const trackIds = selection.tracks.map((track) => track.trackId).join(",");
  const fits = trackIds.length <= TRACK_IDS_METADATA_BUDGET;

  return {
    purchaseKind: "tracks",
    albumSlug: selection.albumSlug,
    commerceSchemaVersion: "1",
    trackCount: String(selection.tracks.length),
    trackIdsComplete: fits ? "true" : "false",
    ...(fits ? { trackIds } : {}),
  };
}

/**
 * Creates one Stripe Checkout Session containing one line item per selected
 * track, in the album's own track order.
 *
 * Quantity is fixed at 1 per line item and is never adjustable: this sells
 * one copy of a specific recording, so a quantity control would be
 * meaningless. Shipping, tax automation, promotion codes, adjustable
 * quantities, subscriptions, and invoice creation are all deliberately left
 * off, and the full-album Price is never added to this Session — album and
 * tracks are mutually exclusive purchase modes in V1.
 */
export async function createTrackCheckoutSession(
  selection: TrustedTrackSelection,
  canonicalOrigin: string,
  idempotencyKey?: string,
): Promise<TrackCheckoutSessionResult> {
  if (selection.tracks.length === 0 || selection.tracks.length > MAX_TRACK_SELECTION) {
    return { ok: false, reason: "priceInvalid", trackId: "", detail: "notFound" };
  }

  const priceVerification = await verifySelectedTrackPrices(selection);
  if (!priceVerification.ok) {
    return priceVerification;
  }

  let client;
  try {
    client = getStripeClient();
  } catch (error) {
    if (error instanceof CommerceConfigError) {
      return { ok: false, reason: "stripeUnavailable" };
    }
    throw error;
  }

  try {
    const session = await client.checkout.sessions.create(
      {
        mode: "payment",
        // Album order, fixed quantity — `selection.tracks` is already ordered
        // by the trusted resolver, never by the request.
        line_items: selection.tracks.map((track) => ({
          price: track.price!.priceId,
          quantity: 1,
        })),
        success_url: buildSuccessUrl(canonicalOrigin),
        cancel_url: buildTrackCancelUrl(canonicalOrigin, selection.albumSlug),
        metadata: buildTrackSessionMetadata(selection),
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );

    if (!session.url) {
      return { ok: false, reason: "stripeError" };
    }

    return { ok: true, url: session.url };
  } catch (error) {
    if (classifyStripeError(error) === "transient") {
      return { ok: false, reason: "stripeUnavailable" };
    }
    return { ok: false, reason: "stripeError" };
  }
}
