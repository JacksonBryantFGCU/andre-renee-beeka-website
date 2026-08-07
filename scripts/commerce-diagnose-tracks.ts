/**
 * Read-only individual-track commerce diagnostic.
 *
 * Reports, per album track, whether a Stripe Price and a private
 * full-quality audio object look configured, and what readiness state the
 * same resolver the site uses (`src/commerce/track-readiness.ts`) would
 * produce. Configuration only — no network call — unless `--connect` is
 * passed, which adds bounded, read-only probes (Stripe test-Price retrieval
 * and an R2 HEAD on the configured object, comparing content type and size).
 *
 * Run with:
 *
 *   pnpm commerce:diagnose-tracks                 (configuration only)
 *   pnpm commerce:diagnose-tracks -- connect      (adds read-only probes)
 *
 * The default mode requires no track files to exist anywhere: an album with
 * no individual sales configured simply reports every track as
 * `unavailable`, which is the expected state today.
 *
 * What this never prints: a full Stripe Price or Product ID, an R2 object
 * key, a private download filename, an internal fulfillment note, or any
 * secret. Object keys are masked and identifiers are reduced to
 * configured/not-configured booleans — a diagnostic that leaks the values it
 * is checking is worse than no diagnostic.
 */
import { getCommerceConfigStatus } from "../src/commerce/env";
import { findDuplicateTrackIds, resolveTrackCommerceReadiness } from "../src/commerce/track-readiness";
import type { RawSanityTrackCommerce } from "../src/commerce/track-sanity-mapping";
import { mapSanityTrackToTrustedCommerce } from "../src/commerce/track-sanity-mapping";
import {
  expectedTrackObjectPrefix,
  MAX_TRACK_SELECTION,
} from "../src/commerce/track-validation";
import type { StripePriceRef } from "../src/commerce/types";
import { DEFAULT_PRESIGN_EXPIRATION_SECONDS, maskObjectKey } from "../src/commerce/validation";
import { isSanityConfigured } from "../src/sanity/lib/env-check";

const TAG = "[commerce:diagnose-tracks]";

/** The one currency track commerce supports today. Mirrors `isValidCurrency`. */
const SUPPORTED_TRACK_CURRENCY = "usd";
/**
 * The bare word `connect`, not `--connect`: the Sanity CLI that runs this
 * script rejects unknown `--flags` before the script starts but forwards bare
 * words, which is the same reason `pnpm audio:diagnose -- check` and
 * `pnpm content:preflight -- production` take that form. The flag spelling is
 * accepted too, for the day that changes.
 */
const CONNECT = process.argv.includes("connect") || process.argv.includes("--connect");

/** Bounds the connectivity mode so one misconfigured album cannot fan out. */
const MAX_PROBES = 25;

interface RawAlbum {
  slug: string | null;
  title: string | null;
  tracks: Array<RawSanityTrackCommerce> | null;
}

const DIAGNOSTIC_QUERY = /* groq */ `*[_type == "album" && defined(slug.current)] | order(releaseDate desc){
  "slug": slug.current,
  title,
  tracks[]{
    id, trackNumber, title,
    individualSaleEnabled, stripePriceId, stripeProductId, unitAmount, currency,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus
  }
}`;

/** A bounded, non-identifying label for a track: its number, or a clipped title. */
function trackLabel(raw: RawSanityTrackCommerce): string {
  if (typeof raw.trackNumber === "number" && raw.trackNumber > 0) {
    return `#${String(raw.trackNumber).padStart(2, "0")}`;
  }
  return (raw.title ?? "(untitled)").slice(0, 40);
}

interface ProbeTarget {
  albumSlug: string;
  trackId: string;
  objectKey: string;
  contentType: string;
  approxFileSizeBytes?: number;
  /** Trusted Price reference, verified read-only against Stripe in connect mode. */
  price?: StripePriceRef;
}

async function runConfigReport(): Promise<ProbeTarget[]> {
  const envStatus = getCommerceConfigStatus();
  console.log(`${TAG} commerceConfigStatus=${envStatus}`);

  if (!isSanityConfigured()) {
    console.log(`${TAG} sanityConfigured=false — cannot enumerate album tracks.`);
    return [];
  }

  const { client } = await import("../src/sanity/lib/client");
  const albums = await client.fetch<RawAlbum[]>(DIAGNOSTIC_QUERY);
  const commerceEnvConfigured = envStatus === "foundationConfigured";
  const probeTargets: ProbeTarget[] = [];

  let enabledCount = 0;
  let readyCount = 0;
  let fulfillmentConfigured = 0;
  let downloadEnabledCount = 0;
  let prefixOkCount = 0;

  for (const album of albums) {
    if (!album.slug) continue;
    const rawTracks = album.tracks ?? [];
    const duplicates = findDuplicateTrackIds(rawTracks.map((t) => t.id ?? ""));

    if (duplicates.size > 0) {
      console.log(
        `${TAG} album=${album.slug} duplicateTrackIds=${duplicates.size} — individual sales are blocked for every affected track.`,
      );
    }

    for (const raw of rawTracks) {
      const track = mapSanityTrackToTrustedCommerce(raw);
      const readiness = resolveTrackCommerceReadiness(track, {
        duplicateTrackId: duplicates.has(track.trackId),
        commerceEnvConfigured,
      });

      if (track.individualSaleEnabled) enabledCount += 1;
      if (readiness.state === "testReady") readyCount += 1;

      // Fulfillment-side counters (Phase 11C). Booleans only — the key
      // itself is never printed, only whether it sits under the private
      // per-album track prefix the authorizer requires.
      if (track.audio?.objectKey) {
        fulfillmentConfigured += 1;
        if (track.audio.downloadEnabled) downloadEnabledCount += 1;
        if (track.audio.objectKey.startsWith(expectedTrackObjectPrefix(album.slug))) {
          prefixOkCount += 1;
        }
      }

      console.log(
        [
          `${TAG} album=${album.slug}`,
          `track=${track.trackId || "(no id)"}`,
          `label=${trackLabel(raw)}`,
          `individualSale=${track.individualSaleEnabled}`,
          `stripePriceConfigured=${Boolean(track.price?.priceId)}`,
          `privateAudioConfigured=${Boolean(track.audio?.objectKey)}`,
          `downloadEnabled=${Boolean(track.audio?.downloadEnabled)}`,
          `amountConfigured=${Boolean(track.price?.unitAmount)}`,
          `currency=${track.price?.currency || "(none)"}`,
          `audioType=${track.audio?.contentType || "(none)"}`,
          `verification=${track.verificationStatus}`,
          `readiness=${readiness.state}`,
          `reason=${readiness.reason}`,
        ].join(" "),
      );

      if (readiness.state === "testReady" && track.audio) {
        probeTargets.push({
          albumSlug: album.slug,
          trackId: track.trackId,
          objectKey: track.audio.objectKey,
          contentType: track.audio.contentType,
          approxFileSizeBytes: track.audio.approxFileSizeBytes,
          price: track.price,
        });
      }
    }
  }

  console.log("");
  console.log(`${TAG} tracksOfferedIndividually=${enabledCount} tracksTestReady=${readyCount}`);

  // Capability summary. Deliberately states what is NOT connected as plainly
  // as what is — a diagnostic that only lists green checks invites the reader
  // to assume the rest works.
  console.log(
    [
      `${TAG} trackCheckoutRoute=POST /api/checkout/tracks`,
      `trackDownloadRoute=POST /api/download/track`,
      `maxSelectableTracks=${MAX_TRACK_SELECTION}`,
      `supportedCurrency=${SUPPORTED_TRACK_CURRENCY}`,
      `sameAlbumOnly=true`,
    ].join(" "),
  );

  const { getCommerceConfigStatus: configStatus } = await import("../src/commerce/env");
  const presigningReady = configStatus() === "foundationConfigured";
  console.log(
    [
      `${TAG} fulfillment: tracksWithPrivateAudio=${fulfillmentConfigured}`,
      `tracksDownloadEnabled=${downloadEnabledCount}`,
      `keysInExpectedTrackPrefix=${prefixOkCount}/${fulfillmentConfigured}`,
      `presigningConfigured=${presigningReady}`,
      `linkLifetimeSeconds=${DEFAULT_PRESIGN_EXPIRATION_SECONDS}`,
      `entitlement=paidStripeSession`,
    ].join(" "),
  );

  return probeTargets;
}

async function runConnectivityProbes(targets: readonly ProbeTarget[]) {
  console.log("");
  console.log(`${TAG} --connect passed: running read-only probes (no mutation, no presigned URL).`);

  if (targets.length === 0) {
    console.log(`${TAG} no test-ready track to probe.`);
    return;
  }

  // Stripe: read-only Price retrieval and comparison against trusted content.
  // Creates nothing, and never prints a Price ID — only whether it verified.
  const { verifyTrustedStripePrice } = await import("../src/commerce/checkout-session-core");
  const { getStripeClient } = await import("../src/commerce/stripe-client");

  try {
    const stripe = getStripeClient();
    for (const target of targets.slice(0, MAX_PROBES)) {
      if (!target.price) continue;
      const verification = await verifyTrustedStripePrice(stripe, target.price);
      console.log(
        `${TAG} album=${target.albumSlug} track=${target.trackId} stripePriceVerified=${verification.ok}` +
          (verification.ok ? "" : ` detail=${"detail" in verification ? verification.detail : verification.reason}`),
      );
    }
  } catch (error) {
    console.log(`${TAG} stripe: Price verification unavailable (${(error as Error).message})`);
  }

  const { probeR2ObjectExists } = await import("../src/commerce/r2-client");

  for (const target of targets.slice(0, MAX_PROBES)) {
    try {
      const result = await probeR2ObjectExists(target.objectKey);
      const sizeNote =
        result.sizeBytes !== undefined && target.approxFileSizeBytes !== undefined
          ? ` sizeMatchesRecord=${result.sizeBytes === target.approxFileSizeBytes}`
          : "";
      console.log(
        `${TAG} album=${target.albumSlug} track=${target.trackId} key=${maskObjectKey(target.objectKey)} exists=${result.exists}` +
          (result.sizeBytes !== undefined ? ` sizeBytes=${result.sizeBytes}` : "") +
          sizeNote,
      );
    } catch (error) {
      console.log(
        `${TAG} album=${target.albumSlug} track=${target.trackId} probe failed (${(error as Error).message})`,
      );
    }
  }

  if (targets.length > MAX_PROBES) {
    console.log(`${TAG} probe limit reached — ${targets.length - MAX_PROBES} track(s) not probed.`);
  }
}

async function main() {
  const targets = await runConfigReport();
  if (CONNECT) await runConnectivityProbes(targets);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
