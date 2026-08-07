/**
 * Domain types for individual-track commerce (Phase 11A).
 *
 * The site sells music two ways, and the two are deliberately separate:
 *
 * - **Full album** — one Stripe Price, one private R2 **ZIP** containing the
 *   FLAC and MP3 versions plus artwork, liner notes, credits, and extras.
 *   See `./types.ts`; nothing in this file changes that flow.
 * - **Individual track** — one Stripe Price per track, delivered as the
 *   single private full-quality **audio object** for that track. No ZIP is
 *   ever built for a track, and no artwork or extras are attached to one.
 *
 * As in `./types.ts`, `PublicTrackCommerce` is the only shape that may reach
 * a Client Component; `TrustedTrackCommerce` and everything reachable from it
 * stays server-side.
 */
import type { StripePriceRef } from "./types";

/**
 * The paid single-track audio formats V1 supports. One paid file per
 * purchasable track — there is no per-track format selector, and a track that
 * needs a different edition is out of V1 scope.
 */
export type PaidTrackAudioType = "audio/flac" | "audio/mpeg";

/**
 * Public, UI-safe purchase readiness for one track.
 *
 * `liveReady` is modeled but never produced today: live Stripe activation is
 * a separate, deliberate step that has not happened, so a fully configured
 * track resolves to `testReady`. Mirrors the album-format resolver's stance.
 */
export type TrackCommerceReadinessState =
  /** Not offered for individual sale at all. The normal state for most tracks. */
  | "unavailable"
  /** Offered, but the configuration is not finished yet. */
  | "incomplete"
  /** Offered, but the configuration is contradictory or unsafe — never sell this. */
  | "invalid"
  /** Fully configured and verified against Stripe test mode. */
  | "testReady"
  /** Reserved for live activation. Nothing produces this in V1. */
  | "liveReady";

/**
 * Why a track is not purchasable. Safe to log and to print in diagnostics —
 * each value names a *category* of problem and never carries a private value
 * such as an object key, filename, or Stripe identifier.
 */
export type TrackCommerceFailureReason =
  | "individualSaleDisabled"
  | "commerceNotConfigured"
  | "missingTrackId"
  | "duplicateTrackId"
  | "missingPrice"
  | "invalidPrice"
  | "missingAmount"
  | "invalidAmount"
  | "missingCurrency"
  | "invalidCurrency"
  | "missingObjectKey"
  | "invalidObjectKey"
  | "missingFilename"
  | "invalidFilename"
  | "unsupportedAudioType"
  | "extensionTypeMismatch"
  | "missingFileSize"
  | "invalidFileSize"
  | "downloadDisabled"
  | "unverified"
  | "none";

export interface TrackCommerceReadiness {
  state: TrackCommerceReadinessState;
  reason: TrackCommerceFailureReason;
}

/**
 * Everything the browser is allowed to know about a track's purchase
 * configuration.
 *
 * Note what is absent and must stay absent: the Stripe Price/Product ID, the
 * R2 object key, the download filename, the content type, the file size, and
 * the internal note. The amount and currency ARE public — they are the price
 * on the page — but the server never trusts them coming back.
 */
export interface PublicTrackCommerce {
  /** Editorial intent. `false` means the track is album-only. */
  individuallyPurchasable: boolean;
  readiness: TrackCommerceReadinessState;
  /** Minor currency units, e.g. 149. Absent unless a valid amount is configured. */
  displayUnitAmount?: number;
  /** Lowercase ISO 4217, e.g. "usd". Absent unless a valid currency is configured. */
  displayCurrency?: string;
  /** Pre-formatted for display, e.g. "$1.49". Absent when the amount is absent. */
  displayPrice?: string;
}

/**
 * Server-only configuration for the single private audio object a track
 * purchase delivers. This is NOT the public preview clip (which lives in
 * Sanity and is a short marketing excerpt) and NOT the full-album ZIP.
 */
export interface PrivateTrackAudioConfig {
  /** Private R2 object key, e.g. "albums/the-long-room/tracks/01-first-track.flac". */
  objectKey: string;
  downloadFilename: string;
  contentType: string;
  approxFileSizeBytes?: number;
  downloadEnabled: boolean;
}

/** A fully trusted, server-only view of one track's commerce configuration. */
export interface TrustedTrackCommerce {
  trackId: string;
  trackNumber: number;
  title: string;
  individualSaleEnabled: boolean;
  price?: StripePriceRef;
  audio?: PrivateTrackAudioConfig;
  verificationStatus: "verified" | "unverified";
}

/** A `TrustedTrackCommerce` with its owning album's identity attached. Server-only. */
export interface TrustedTrackCommerceLookup extends TrustedTrackCommerce {
  albumId: string;
  albumSlug: string;
}

/** Why `getTrustedTrackCommerce` could not return a usable configuration. */
export type TrackLookupFailureReason =
  | "sanityUnconfigured"
  | "invalidAlbumSlug"
  | "invalidTrackId"
  | "albumNotFound"
  | "trackNotFound"
  | "duplicateTrackId"
  | "notReady";

export type TrackCommerceLookupResult =
  | { ok: true; lookup: TrustedTrackCommerceLookup }
  | { ok: false; reason: TrackLookupFailureReason; readinessReason?: TrackCommerceFailureReason };

/** Why `resolveTrustedTrackSelection` refused a multi-track selection. */
export type TrackSelectionFailureReason =
  | "sanityUnconfigured"
  | "invalidAlbumSlug"
  | "emptySelection"
  | "invalidTrackId"
  | "duplicateSelection"
  | "tooManyTracks"
  | "albumNotFound"
  | "trackNotFound"
  | "trackNotReady"
  | "mixedCurrency"
  | "unsafeTotal";

/**
 * A resolved, server-trusted selection. `tracks` follows the ALBUM's track
 * order, never the order the request listed them in, and `totalUnitAmount` is
 * summed from trusted integer minor units — no caller-supplied total is ever
 * accepted or echoed back.
 */
export interface TrustedTrackSelection {
  albumId: string;
  albumSlug: string;
  tracks: TrustedTrackCommerceLookup[];
  totalUnitAmount: number;
  currency: string;
}

export type TrackSelectionResult =
  | { ok: true; selection: TrustedTrackSelection }
  | {
      ok: false;
      reason: TrackSelectionFailureReason;
      /** Set only for `trackNotReady`, describing the first offending track's category of problem. */
      readinessReason?: TrackCommerceFailureReason;
    };
