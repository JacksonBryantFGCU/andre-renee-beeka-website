/**
 * Purchase-readiness resolver for one individual track.
 *
 * Pure: no network call, no environment read of its own, no throwing. An
 * incomplete or contradictory setup resolves to a non-purchasable state with
 * a safe reason — it never resolves to "sell it anyway". Every field checked
 * here comes from the trusted server-side Sanity read; the browser supplies
 * none of it.
 *
 * The distinction between the two failure families is deliberate:
 *
 * - `incomplete` — a field has not been filled in yet. Expected during setup.
 * - `invalid` — a field IS filled in and is wrong, unsafe, or contradicts
 *   another field (a traversing object key, a `.mp3` filename on a FLAC
 *   track). This is a mistake someone must look at, not an unfinished step.
 */
import { isSafeMinorAmount } from "./money";
import type { TrackCommerceReadiness, TrustedTrackCommerce } from "./track-types";
import {
  isExpectedTrackExtension,
  isSupportedPaidTrackAudioType,
  isValidTrackFileSize,
  isValidTrackId,
} from "./track-validation";
import {
  isSafeDownloadFilename,
  isValidCurrency,
  isValidObjectKey,
  isValidStripePriceId,
} from "./validation";

export interface TrackReadinessOptions {
  /**
   * Whether another track on the same album claims this track's ID. Computed
   * across the album by the caller — a resolver looking at one track cannot
   * see it. A duplicate makes the purchase mapping ambiguous, so it fails
   * closed rather than guessing which track was meant.
   */
  duplicateTrackId?: boolean;
  /**
   * Whether the Stripe/R2 environment is configured at all. Defaults to
   * `true` so the resolver stays a pure function of its content input in
   * tests; the site and the diagnostics pass the real status so an
   * unconfigured machine reports `incomplete`, not `testReady`.
   */
  commerceEnvConfigured?: boolean;
}

export function resolveTrackCommerceReadiness(
  track: TrustedTrackCommerce,
  options: TrackReadinessOptions = {},
): TrackCommerceReadiness {
  const { duplicateTrackId = false, commerceEnvConfigured = true } = options;

  // Identity is checked before intent: a track with a broken or ambiguous ID
  // cannot be sold even if every other field is perfect, because there is no
  // sound way to record what was bought.
  if (!isValidTrackId(track.trackId)) {
    return { state: "invalid", reason: "missingTrackId" };
  }
  if (duplicateTrackId) {
    return { state: "invalid", reason: "duplicateTrackId" };
  }

  if (!track.individualSaleEnabled) {
    return { state: "unavailable", reason: "individualSaleDisabled" };
  }

  if (!commerceEnvConfigured) {
    return { state: "incomplete", reason: "commerceNotConfigured" };
  }

  // --- Price ---------------------------------------------------------------
  const price = track.price;
  if (!price || !price.priceId) {
    return { state: "incomplete", reason: "missingPrice" };
  }
  if (!isValidStripePriceId(price.priceId)) {
    return { state: "invalid", reason: "invalidPrice" };
  }
  if (price.unitAmount === undefined || price.unitAmount === null || price.unitAmount === 0) {
    return { state: "incomplete", reason: "missingAmount" };
  }
  if (!isSafeMinorAmount(price.unitAmount)) {
    return { state: "invalid", reason: "invalidAmount" };
  }
  if (!price.currency) {
    return { state: "incomplete", reason: "missingCurrency" };
  }
  if (!isValidCurrency(price.currency)) {
    return { state: "invalid", reason: "invalidCurrency" };
  }

  // --- Private audio object ------------------------------------------------
  const audio = track.audio;
  if (!audio || !audio.objectKey) {
    return { state: "incomplete", reason: "missingObjectKey" };
  }
  if (!isValidObjectKey(audio.objectKey)) {
    return { state: "invalid", reason: "invalidObjectKey" };
  }
  if (!audio.downloadFilename) {
    return { state: "incomplete", reason: "missingFilename" };
  }
  if (!isSafeDownloadFilename(audio.downloadFilename)) {
    return { state: "invalid", reason: "invalidFilename" };
  }
  if (!audio.contentType) {
    return { state: "incomplete", reason: "unsupportedAudioType" };
  }
  if (!isSupportedPaidTrackAudioType(audio.contentType)) {
    return { state: "invalid", reason: "unsupportedAudioType" };
  }
  if (!isExpectedTrackExtension(audio.downloadFilename, audio.contentType)) {
    return { state: "invalid", reason: "extensionTypeMismatch" };
  }
  // Size is optional to record but must be plausible when it is: a wrong
  // value usually means the key points at the wrong object.
  if (audio.approxFileSizeBytes !== undefined && !isValidTrackFileSize(audio.approxFileSizeBytes)) {
    return { state: "invalid", reason: "invalidFileSize" };
  }
  if (!audio.downloadEnabled) {
    return { state: "incomplete", reason: "downloadDisabled" };
  }

  if (track.verificationStatus !== "verified") {
    return { state: "incomplete", reason: "unverified" };
  }

  // `liveReady` is unreachable by design: no live Stripe activation exists.
  return { state: "testReady", reason: "none" };
}

/**
 * The track IDs that appear more than once in an album's track list.
 *
 * Computed once per album and handed to the resolver, so a duplicate blocks
 * every copy of the ambiguous ID rather than silently resolving to whichever
 * one happened to be found first.
 */
export function findDuplicateTrackIds(trackIds: readonly string[]): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of trackIds) {
    if (!id) continue;
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return duplicates;
}
