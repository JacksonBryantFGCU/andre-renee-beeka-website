/**
 * Pure, CLI-safe trusted lookups for individual-track commerce.
 *
 * As with `./lookup-core.ts`, this module deliberately does NOT
 * `import "server-only"`, so `sanity exec`/tsx scripts can import it.
 * Application route handlers and server components must import
 * `./track-lookup.ts` (the guarded wrapper) instead.
 *
 * These two functions are where a future Phase 11B Checkout Session and
 * Phase 11C per-track fulfillment must resolve pricing and private files
 * from. They fail closed: a non-`ok` result means "do not sell or deliver
 * this", and no caller may build a fallback around one. Nothing here
 * contacts Stripe or R2 — that stays in the phases that actually charge and
 * deliver.
 *
 * What the browser is ever allowed to submit is `albumSlug` and
 * `selectedTrackIds`. Everything else — amounts, currency, Price IDs, object
 * keys, filenames, content types, totals — is resolved here from published
 * content, and a value that arrives from the browser is never read.
 */
import { findDuplicateTrackIds, resolveTrackCommerceReadiness } from "./track-readiness";
import { mapSanityTrackToTrustedCommerce, type RawSanityTrackCommerce } from "./track-sanity-mapping";
import type {
  TrackCommerceFailureReason,
  TrackCommerceLookupResult,
  TrackCommerceReadinessState,
  TrackSelectionResult,
  TrustedTrackCommerceLookup,
} from "./track-types";
import {
  expectedTrackObjectPrefix,
  isExpectedTrackExtension,
  isSupportedPaidTrackAudioType,
  isValidAlbumSlugShape,
  isValidTrackId,
  MAX_TRACK_SELECTION,
} from "./track-validation";
import { isSafeDownloadFilename, isValidObjectKey } from "./validation";
import { sumMinorAmounts } from "./money";

/* -------------------------------------------------------------------------- */
/* Sanitized audit for the launch preflights                                   */
/* -------------------------------------------------------------------------- */

/**
 * What a launch preflight is allowed to learn about one track's private
 * configuration: booleans and a readiness verdict, never a value.
 *
 * This shape exists so `content:preflight` and `launch:preflight` can block a
 * production launch on things only the server can see — a placeholder object
 * key, the public preview clip wired up as the paid file — without the
 * preflight ever holding, printing, or logging the object key, filename, or
 * Stripe identifier that produced the verdict.
 */
export interface TrackCommerceAudit {
  albumSlug: string;
  trackId: string;
  trackNumber: number;
  individualSaleEnabled: boolean;
  readiness: TrackCommerceReadinessState;
  readinessReason: TrackCommerceFailureReason;
  hasValidTrackId: boolean;
  hasDuplicateTrackId: boolean;
  /** The private object key or download filename reads as a test/dummy artefact. */
  looksLikeTestAsset: boolean;
  /** The paid file appears to be the public preview clip. Never acceptable. */
  reusesPublicPreview: boolean;
  audioTypeSupported: boolean;
  amountConfigured: boolean;
  currency: string | null;
  /** Download is switched on but the private object is missing. */
  downloadEnabledWithoutObject: boolean;
  verified: boolean;
  /* --- Phase 11C fulfillment readiness (booleans only) ------------------- */
  /** A private audio object key is configured at all. */
  hasPrivateAudioObject: boolean;
  /** Download delivery is switched on for this track. */
  downloadEnabled: boolean;
  /** The object key sits under `albums/<slug>/tracks/`, as fulfillment requires. */
  objectKeyInTrackPrefix: boolean;
  /** A byte size is recorded, enabling the R2 size cross-check at download time. */
  fileSizeRecorded: boolean;
  /** Everything the download authorizer checks without touching the network passes. */
  fulfillmentConfigComplete: boolean;
}

/** Filenames and keys that read as development artefacts rather than product. */
const TEST_ASSET_PATTERN = /(^|[^a-z])(test|dummy|sample|placeholder|example)([^a-z]|$)/i;

function basename(value: string): string {
  const withoutQuery = value.split(/[?#]/)[0];
  return withoutQuery.slice(withoutQuery.lastIndexOf("/") + 1).toLowerCase();
}

interface RawSanityAlbumForTrackLookup {
  _id: string;
  slug: string | null;
  tracks: Array<RawSanityTrackCommerce> | null;
}

/**
 * Only the commerce-relevant track fields, and only from published albums.
 * Preview fields are deliberately absent: preview readiness and purchase
 * readiness are independent, and this path has no business reading a public
 * clip URL.
 */
const TRACK_LOOKUP_PROJECTION = /* groq */ `{
  _id,
  "slug": slug.current,
  tracks[]{
    id, trackNumber, title,
    individualSaleEnabled, stripePriceId, stripeProductId, unitAmount, currency,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus
  }
}`;

async function fetchAlbumForTrackLookup(
  albumSlug: string,
): Promise<{ ok: true; album: RawSanityAlbumForTrackLookup } | { ok: false; reason: "sanityUnconfigured" | "albumNotFound" }> {
  // Relative imports, not the `@/*` alias — see the note in `./lookup-core.ts`.
  const { isSanityConfigured } = await import("../sanity/lib/env-check");
  if (!isSanityConfigured()) {
    return { ok: false, reason: "sanityUnconfigured" };
  }

  const { client } = await import("../sanity/lib/client");
  const album = await client.fetch<RawSanityAlbumForTrackLookup | null>(
    /* groq */ `*[_type == "album" && slug.current == $slug][0] ${TRACK_LOOKUP_PROJECTION}`,
    { slug: albumSlug },
  );

  if (!album) return { ok: false, reason: "albumNotFound" };
  return { ok: true, album };
}

async function commerceEnvConfigured(): Promise<boolean> {
  const { getCommerceConfigStatus } = await import("./env");
  return getCommerceConfigStatus() === "foundationConfigured";
}

/**
 * Resolves one track's trusted commerce configuration by its stable ID.
 *
 * Returns `ok: true` only when the same readiness resolver the public site
 * uses says the track is fully configured and verified (`testReady`).
 */
export async function getTrustedTrackCommerce(
  albumSlug: string,
  trackId: string,
): Promise<TrackCommerceLookupResult> {
  if (!isValidAlbumSlugShape(albumSlug)) {
    return { ok: false, reason: "invalidAlbumSlug" };
  }
  if (!isValidTrackId(trackId)) {
    return { ok: false, reason: "invalidTrackId" };
  }

  const fetched = await fetchAlbumForTrackLookup(albumSlug);
  if (!fetched.ok) return { ok: false, reason: fetched.reason };

  const { album } = fetched;
  const rawTracks = album.tracks ?? [];
  const duplicates = findDuplicateTrackIds(rawTracks.map((t) => t.id ?? ""));

  const raw = rawTracks.find((t) => t.id === trackId);
  if (!raw) {
    return { ok: false, reason: "trackNotFound" };
  }
  if (duplicates.has(trackId)) {
    return { ok: false, reason: "duplicateTrackId" };
  }

  const track = mapSanityTrackToTrustedCommerce(raw);
  const readiness = resolveTrackCommerceReadiness(track, {
    duplicateTrackId: false,
    commerceEnvConfigured: await commerceEnvConfigured(),
  });

  if (readiness.state !== "testReady") {
    return { ok: false, reason: "notReady", readinessReason: readiness.reason };
  }

  return {
    ok: true,
    lookup: { ...track, albumId: album._id, albumSlug: album.slug ?? albumSlug },
  };
}

/**
 * Resolves a multi-track selection into a trusted, priced set.
 *
 * Every rule here is a fail-closed check on caller input:
 *
 * - the album slug and every track ID must be well-formed;
 * - the selection must be non-empty, duplicate-free, and within
 *   `MAX_TRACK_SELECTION`;
 * - every requested track must exist on THAT album and be `testReady`;
 * - every track must share one currency, so a future Checkout Session can
 *   never mix them;
 * - the total is summed from trusted integer minor units, and an unsafe sum
 *   is refused rather than rounded.
 *
 * The result follows the album's own track order, not the request's, so the
 * caller cannot influence line-item ordering either.
 */
export async function resolveTrustedTrackSelection(
  albumSlug: string,
  selectedTrackIds: readonly string[],
): Promise<TrackSelectionResult> {
  if (!isValidAlbumSlugShape(albumSlug)) {
    return { ok: false, reason: "invalidAlbumSlug" };
  }
  if (!Array.isArray(selectedTrackIds) || selectedTrackIds.length === 0) {
    return { ok: false, reason: "emptySelection" };
  }
  if (selectedTrackIds.length > MAX_TRACK_SELECTION) {
    return { ok: false, reason: "tooManyTracks" };
  }
  if (!selectedTrackIds.every((id) => isValidTrackId(id))) {
    return { ok: false, reason: "invalidTrackId" };
  }

  const requested = new Set(selectedTrackIds);
  if (requested.size !== selectedTrackIds.length) {
    return { ok: false, reason: "duplicateSelection" };
  }

  const fetched = await fetchAlbumForTrackLookup(albumSlug);
  if (!fetched.ok) return { ok: false, reason: fetched.reason };

  const { album } = fetched;
  const rawTracks = album.tracks ?? [];
  const duplicates = findDuplicateTrackIds(rawTracks.map((t) => t.id ?? ""));
  const envConfigured = await commerceEnvConfigured();

  // Album order, not request order.
  const ordered = rawTracks.filter((t) => t.id && requested.has(t.id));
  if (ordered.length !== requested.size) {
    return { ok: false, reason: "trackNotFound" };
  }

  const tracks: TrustedTrackCommerceLookup[] = [];
  for (const raw of ordered) {
    const track = mapSanityTrackToTrustedCommerce(raw);
    const readiness = resolveTrackCommerceReadiness(track, {
      duplicateTrackId: duplicates.has(track.trackId),
      commerceEnvConfigured: envConfigured,
    });

    if (readiness.state !== "testReady") {
      return { ok: false, reason: "trackNotReady", readinessReason: readiness.reason };
    }

    tracks.push({ ...track, albumId: album._id, albumSlug: album.slug ?? albumSlug });
  }

  const currencies = new Set(tracks.map((t) => t.price!.currency));
  if (currencies.size !== 1) {
    return { ok: false, reason: "mixedCurrency" };
  }

  const totalUnitAmount = sumMinorAmounts(tracks.map((t) => t.price!.unitAmount));
  if (totalUnitAmount === null) {
    return { ok: false, reason: "unsafeTotal" };
  }

  return {
    ok: true,
    selection: {
      albumId: album._id,
      albumSlug: album.slug ?? albumSlug,
      tracks,
      totalUnitAmount,
      currency: [...currencies][0],
    },
  };
}

/**
 * Every track on one album, mapped to the trusted server-only shape, in album
 * order — regardless of readiness.
 *
 * Unlike `resolveTrustedTrackSelection` this does not filter or fail on
 * unready tracks, because its caller is the *Session verifier*, which needs
 * to recognize what a past purchase referred to rather than decide what may
 * be sold now. A track whose sale was since switched off must still be
 * identifiable on a receipt.
 */
export async function getTrustedAlbumTrackCommerce(
  albumSlug: string,
): Promise<
  | { ok: true; albumId: string; albumSlug: string; tracks: TrustedTrackCommerceLookup[] }
  | { ok: false; reason: "sanityUnconfigured" | "invalidAlbumSlug" | "albumNotFound" }
> {
  if (!isValidAlbumSlugShape(albumSlug)) {
    return { ok: false, reason: "invalidAlbumSlug" };
  }

  const fetched = await fetchAlbumForTrackLookup(albumSlug);
  if (!fetched.ok) return { ok: false, reason: fetched.reason };

  const { album } = fetched;
  const resolvedSlug = album.slug ?? albumSlug;

  return {
    ok: true,
    albumId: album._id,
    albumSlug: resolvedSlug,
    tracks: (album.tracks ?? []).map((raw) => ({
      ...mapSanityTrackToTrustedCommerce(raw),
      albumId: album._id,
      albumSlug: resolvedSlug,
    })),
  };
}

/**
 * Audits every published album's track-commerce configuration, returning only
 * sanitized verdicts.
 *
 * The private values are read inside this function and discarded here — the
 * caller receives booleans. That containment is the whole point: the launch
 * preflights get to block on "the paid file is still the test tone" without
 * ever being handed the object key that says so.
 *
 * Read-only, published documents only, no Stripe or R2 call.
 */
export async function collectTrackCommerceAudits(): Promise<TrackCommerceAudit[]> {
  const { isSanityConfigured } = await import("../sanity/lib/env-check");
  if (!isSanityConfigured()) return [];

  const { client } = await import("../sanity/lib/client");
  const albums = await client.fetch<
    Array<{
      slug: string | null;
      tracks: Array<RawSanityTrackCommerce & { previewFileUrl?: string | null; previewExternalUrl?: string | null }> | null;
    }>
  >(/* groq */ `*[_type == "album" && defined(slug.current)]{
    "slug": slug.current,
    tracks[]{
      id, trackNumber, title,
      individualSaleEnabled, stripePriceId, stripeProductId, unitAmount, currency,
      r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
      commerceVerificationStatus,
      "previewFileUrl": previewFile.asset->url,
      previewExternalUrl
    }
  }`);

  const envConfigured = await commerceEnvConfigured();
  const audits: TrackCommerceAudit[] = [];

  for (const album of albums) {
    if (!album.slug) continue;
    const rawTracks = album.tracks ?? [];
    const duplicates = findDuplicateTrackIds(rawTracks.map((t) => t.id ?? ""));

    for (const raw of rawTracks) {
      const track = mapSanityTrackToTrustedCommerce(raw);
      const hasDuplicateTrackId = Boolean(raw.id) && duplicates.has(raw.id!);
      const readiness = resolveTrackCommerceReadiness(track, {
        duplicateTrackId: hasDuplicateTrackId,
        commerceEnvConfigured: envConfigured,
      });

      const objectKey = track.audio?.objectKey ?? "";
      const filename = track.audio?.downloadFilename ?? "";
      const previewUrls = [raw.previewFileUrl, raw.previewExternalUrl].filter(
        (url): url is string => Boolean(url),
      );

      audits.push({
        albumSlug: album.slug,
        trackId: track.trackId,
        trackNumber: track.trackNumber,
        individualSaleEnabled: track.individualSaleEnabled,
        readiness: readiness.state,
        readinessReason: readiness.reason,
        hasValidTrackId: isValidTrackId(track.trackId),
        hasDuplicateTrackId,
        looksLikeTestAsset:
          TEST_ASSET_PATTERN.test(basename(objectKey)) || TEST_ASSET_PATTERN.test(filename),
        // The public preview is a short marketing excerpt on the Sanity CDN;
        // it is never the product. Matching basenames means the two have been
        // crossed, which would sell a customer the clip they can already hear.
        reusesPublicPreview:
          objectKey.length > 0 &&
          previewUrls.some((url) => basename(url) === basename(objectKey)),
        audioTypeSupported: isSupportedPaidTrackAudioType(track.audio?.contentType),
        amountConfigured: Boolean(track.price?.unitAmount),
        currency: track.price?.currency || null,
        downloadEnabledWithoutObject: Boolean(track.audio?.downloadEnabled) && objectKey.length === 0,
        verified: track.verificationStatus === "verified",
        hasPrivateAudioObject: objectKey.length > 0,
        downloadEnabled: Boolean(track.audio?.downloadEnabled),
        objectKeyInTrackPrefix:
          objectKey.length > 0 && objectKey.startsWith(expectedTrackObjectPrefix(album.slug)),
        fileSizeRecorded: track.audio?.approxFileSizeBytes !== undefined,
        // Mirrors the network-free half of `authorizePurchasedTrackDownload`,
        // so the preflight can say whether a paid download would succeed
        // without ever performing one.
        fulfillmentConfigComplete:
          objectKey.length > 0 &&
          isValidObjectKey(objectKey) &&
          objectKey.startsWith(expectedTrackObjectPrefix(album.slug)) &&
          isSafeDownloadFilename(filename) &&
          isSupportedPaidTrackAudioType(track.audio?.contentType) &&
          isExpectedTrackExtension(filename, track.audio?.contentType ?? "") &&
          Boolean(track.audio?.downloadEnabled) &&
          track.verificationStatus === "verified",
      });
    }
  }

  return audits;
}
