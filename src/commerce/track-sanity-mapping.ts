/**
 * The one place raw Stripe/R2 identifiers are read off a Sanity *track*
 * record, and the one place the public display contract is derived from them.
 *
 * Mirrors `./sanity-mapping.ts` (album formats) in both structure and intent:
 * pure, no I/O, no secrets, and shared by every caller that reads a raw
 * Sanity track — `src/content/normalize/album.ts`,
 * `src/commerce/track-lookup-core.ts`, and
 * `scripts/commerce-diagnose-tracks.ts` — so the site, the trusted lookup,
 * and the diagnostic can never disagree about what a track's configuration
 * means.
 *
 * `mapSanityTrackToTrustedCommerce` produces a server-only shape. Callers are
 * responsible for never serializing it to a Client Component; the public
 * counterpart, `toPublicTrackCommerce`, is what the browser gets.
 */
import { formatMinorAmount, isSafeMinorAmount } from "./money";
import type {
  PublicTrackCommerce,
  TrackCommerceReadiness,
  TrustedTrackCommerce,
} from "./track-types";
import { isValidCurrency } from "./validation";

/**
 * Structural shape of one raw `track` item from the Sanity `tracks[]` GROQ
 * projection (see `src/sanity/lib/queries.ts`). Declared independently of
 * `sanity.types.ts` so CLI scripts can share it.
 */
export interface RawSanityTrackCommerce {
  id: string | null;
  trackNumber: number | null;
  title: string | null;
  individualSaleEnabled: boolean | null;
  stripePriceId: string | null;
  stripeProductId: string | null;
  unitAmount: number | null;
  currency: string | null;
  r2ObjectKey: string | null;
  downloadFilename: string | null;
  contentType: string | null;
  approxFileSizeBytes: number | null;
  downloadEnabled: boolean | null;
  commerceVerificationStatus: string | null;
}

export function mapSanityTrackToTrustedCommerce(t: RawSanityTrackCommerce): TrustedTrackCommerce {
  const hasPrice = Boolean(t.stripePriceId);
  const hasAudio = Boolean(t.r2ObjectKey || t.downloadFilename || t.contentType);

  return {
    trackId: t.id ?? "",
    trackNumber: t.trackNumber ?? 0,
    title: t.title ?? "",
    individualSaleEnabled: Boolean(t.individualSaleEnabled),
    price: hasPrice
      ? {
          priceId: t.stripePriceId ?? "",
          productId: t.stripeProductId ?? undefined,
          unitAmount: t.unitAmount ?? 0,
          currency: (t.currency ?? "").toLowerCase(),
        }
      : undefined,
    audio: hasAudio
      ? {
          objectKey: t.r2ObjectKey ?? "",
          downloadFilename: t.downloadFilename ?? "",
          contentType: (t.contentType ?? "").toLowerCase(),
          approxFileSizeBytes: t.approxFileSizeBytes ?? undefined,
          downloadEnabled: Boolean(t.downloadEnabled),
        }
      : undefined,
    verificationStatus: t.commerceVerificationStatus === "verified" ? "verified" : "unverified",
  };
}

/**
 * Narrows a trusted track record plus its resolved readiness down to the
 * public display contract.
 *
 * This is the boundary. Everything private — the Stripe Price and Product
 * IDs, the R2 object key, the download filename, the content type, the file
 * size, the internal note — is dropped here by construction rather than by
 * deletion, because the returned object is built field by field from an
 * explicit list.
 *
 * The amount survives only when it is a safe integer in a supported currency,
 * so a half-configured price reads as "no price" rather than as free.
 */
export function toPublicTrackCommerce(
  track: TrustedTrackCommerce,
  readiness: TrackCommerceReadiness,
): PublicTrackCommerce {
  const amount = track.price?.unitAmount;
  const currency = track.price?.currency;
  const showPrice = isSafeMinorAmount(amount) && isValidCurrency(currency);

  return {
    individuallyPurchasable: track.individualSaleEnabled,
    readiness: readiness.state,
    ...(showPrice
      ? {
          displayUnitAmount: amount,
          displayCurrency: currency.toLowerCase(),
          displayPrice: formatMinorAmount(amount, currency) ?? undefined,
        }
      : {}),
  };
}
