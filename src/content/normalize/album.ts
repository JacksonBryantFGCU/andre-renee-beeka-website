import { getCommerceConfigStatus } from "@/commerce/env";
import { resolveCommerceReadiness } from "@/commerce/readiness";
import { mapSanityFormatToTrustedCommerceFormat } from "@/commerce/sanity-mapping";
import { findDuplicateTrackIds, resolveTrackCommerceReadiness } from "@/commerce/track-readiness";
import {
  mapSanityTrackToTrustedCommerce,
  toPublicTrackCommerce,
} from "@/commerce/track-sanity-mapping";
import type {
  Album,
  AlbumAvailability,
  AlbumCredits,
  AlbumFormat,
  Contributor,
  DonationCommitment,
  MediaAsset,
  StreamingLink,
  Track,
} from "@/data/types";
import type { ALBUM_BY_SLUG_QUERY_RESULT, ALBUMS_QUERY_RESULT } from "@/sanity/types";
import { PREVIEW_ISSUE_MESSAGES, resolveFeaturedPreviewTrackId, resolvePreview } from "./preview";
import { toMediaAsset, toVerifiable } from "./shared";

type SanityAlbumDetail = NonNullable<ALBUM_BY_SLUG_QUERY_RESULT>;
type SanityAlbumSummary = ALBUMS_QUERY_RESULT[number];
type SanityAlbum = SanityAlbumDetail | SanityAlbumSummary;

const AVAILABILITY_MAP: Record<string, AlbumAvailability> = {
  available: "available",
  soldOut: "soldOut",
  comingSoon: "comingSoon",
  // The UI does not yet model "unavailable" as a distinct state.
  unavailable: "soldOut",
};

/** Only formats the UI currently renders. "other" formats are excluded until the UI supports them. */
const SUPPORTED_FORMAT_IDS = new Set(["vinyl", "cd", "digital"]);

/**
 * `normalizeFormats` is the one place raw Stripe/R2 identifiers from Sanity
 * flow through this module — `mapSanityFormatToTrustedCommerceFormat` reads
 * them, `resolveCommerceReadiness` consumes them, and only the resulting
 * public `commerceReadiness` enum survives into the returned `AlbumFormat`.
 */
function normalizeFormats(sanity: SanityAlbum["formats"]): AlbumFormat[] {
  return (sanity ?? [])
    .filter((f): f is NonNullable<typeof f> => Boolean(f?.formatType && SUPPORTED_FORMAT_IDS.has(f.formatType)))
    .filter((f) => f.enabled !== false)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((f) => ({
      id: f.formatType as AlbumFormat["id"],
      label: f.label || f.formatType!,
      price: f.price ?? 0,
      commerceReadiness: resolveCommerceReadiness(mapSanityFormatToTrustedCommerceFormat(f)).state,
      ...toVerifiable(f.verification),
    }));
}

/**
 * Maps Sanity tracks to the public `Track` contract.
 *
 * Preview resolution is delegated to `resolvePreview` so the site and the
 * `pnpm audio:diagnose` script agree on exactly one definition of "playable":
 * enabled AND carrying a source whose URL survives scheme validation. Authoring
 * problems are logged in development only and never surface publicly.
 */
function normalizeTracks(sanity: SanityAlbumDetail["tracks"]): Track[] {
  const raw = (sanity ?? []).filter((t): t is NonNullable<typeof t> => Boolean(t));

  // Duplicate IDs are resolved across the whole album before any single
  // track is mapped, so an ambiguous ID blocks every copy of itself rather
  // than resolving to whichever one sorted first.
  const duplicateTrackIds = findDuplicateTrackIds(raw.map((t) => t.id ?? ""));
  const commerceEnvConfigured = getCommerceConfigStatus() === "foundationConfigured";

  return raw
    .sort((a, b) => (a.trackNumber ?? 0) - (b.trackNumber ?? 0))
    .map((t) => {
      const preview = resolvePreview({
        previewEnabled: t.previewEnabled,
        previewFileUrl: t.previewFileUrl,
        previewExternalUrl: t.previewExternalUrl,
        previewLabel: t.previewLabel,
        previewApproxSeconds: t.previewApproxSeconds,
        verificationStatus: t.verification?.status,
      });

      if (process.env.NODE_ENV !== "production" && preview.issues.length > 0) {
        console.warn(
          `[content/album] preview issues for track "${t.title ?? t.id}":`,
          preview.issues.map((issue) => PREVIEW_ISSUE_MESSAGES[issue]),
        );
      }

      // Individual-track commerce: the raw Stripe/R2 values are read here,
      // consumed by the readiness resolver, and dropped — only the public
      // display summary survives into the returned `Track`, exactly as
      // `normalizeFormats` does for the full album.
      const trustedCommerce = mapSanityTrackToTrustedCommerce(t);
      const commerce = toPublicTrackCommerce(
        trustedCommerce,
        resolveTrackCommerceReadiness(trustedCommerce, {
          duplicateTrackId: Boolean(t.id) && duplicateTrackIds.has(t.id!),
          commerceEnvConfigured,
        }),
      );

      return {
        id: t.id || `t${t.trackNumber ?? 0}`,
        number: String(t.trackNumber ?? 0).padStart(2, "0"),
        title: t.title ?? "Untitled track",
        duration: t.duration ?? "0:00",
        hasPreview: preview.enabled,
        previewUrl: preview.url,
        previewSource: preview.sourceType,
        previewLabel: preview.label,
        previewApproxSeconds: preview.approxSeconds,
        previewVerification: preview.verification,
        commerce,
      };
    });
}


const CREDIT_ROLE_PATTERNS: Record<keyof Omit<AlbumCredits, "verification" | "verificationNote">, RegExp> = {
  writtenBy: /writ/i,
  producedBy: /produc/i,
  engineeredBy: /engineer/i,
  band: /band/i,
};

function normalizeCredits(sanity: SanityAlbumDetail["credits"]): AlbumCredits {
  const entries = (sanity ?? []).filter((c): c is NonNullable<typeof c> => Boolean(c));

  const findNames = (pattern: RegExp) =>
    entries.find((c) => c.role && pattern.test(c.role))?.names?.filter(Boolean).join(", ") ?? "";

  const allVerified = entries.length > 0 && entries.every((c) => c.verification?.status === "verified");

  // `AlbumCredits` is a fixed four-field shape (written/produced/engineered/
  // band) while Sanity models an open list of role/name entries. Any role
  // that doesn't match one of the four known keyword patterns has nowhere
  // safe to go — rather than guess an attribution, it's dropped, with a
  // dev-only warning so the gap is visible without ever showing a public
  // "unrecognized role" badge.
  if (process.env.NODE_ENV !== "production") {
    const patterns = Object.values(CREDIT_ROLE_PATTERNS);
    const unrecognized = entries.filter((c) => !c.role || !patterns.some((p) => p.test(c.role!)));
    if (unrecognized.length > 0) {
      console.warn(
        "[content/album] dropping unrecognized credit role(s):",
        unrecognized.map((c) => c.role ?? "(none)"),
      );
    }
  }

  return {
    writtenBy: findNames(CREDIT_ROLE_PATTERNS.writtenBy),
    producedBy: findNames(CREDIT_ROLE_PATTERNS.producedBy),
    engineeredBy: findNames(CREDIT_ROLE_PATTERNS.engineeredBy),
    band: findNames(CREDIT_ROLE_PATTERNS.band),
    verification: allVerified ? "verified" : "unverified",
    verificationNote: entries.length === 0 ? "No credits entered yet." : undefined,
  };
}

function normalizeContributors(sanity: SanityAlbumDetail["contributors"]): Contributor[] {
  return (sanity ?? []).flatMap((person) =>
    person.name?.trim() ? [{ name: person.name, role: person.role?.trim() ? person.role : undefined }] : [],
  );
}

function normalizePurchase(sanity: SanityAlbumDetail["purchase"]): Album["purchase"] {
  const enabled = (sanity ?? []).filter((p): p is NonNullable<typeof p> => Boolean(p) && p.enabled !== false);
  const chosen = enabled.find((p) => p.kind === "external" && p.url) ?? enabled[0];

  if (!chosen) {
    return { kind: "placeholder", note: "Online purchasing will be available at launch." };
  }

  return {
    kind: chosen.kind === "external" ? "external" : "placeholder",
    href: chosen.url ?? undefined,
    note: chosen.note || "Online purchasing will be available at launch.",
  };
}

function normalizeStreaming(sanity: SanityAlbumDetail["streamingLinks"]): StreamingLink[] {
  return (sanity ?? [])
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((s) => ({ label: s.label || s.platform || "Listen", href: s.url || null }));
}

export function normalizeDonationCommitment(
  slug: string,
  albumTitle: string,
  sanity: SanityAlbumDetail["donationCommitment"],
): DonationCommitment | null {
  if (!sanity?.enabled) return null;

  const contribution =
    sanity.contributionType === "percentage" && typeof sanity.percentage === "number"
      ? `${sanity.percentage}% of ${basisLabel(sanity.calculationBasis)}`
      : sanity.contributionType === "fixedAmount" && typeof sanity.fixedAmount === "number"
        ? `A fixed ${sanity.currency || "USD"} ${sanity.fixedAmount} per purchase`
        : "Contribution amount to be confirmed";

  const period =
    sanity.startDate && sanity.endDate
      ? `${sanity.startDate} – ${sanity.endDate}`
      : sanity.startDate
        ? `From ${sanity.startDate}`
        : "Dates to be confirmed";

  return {
    id: `${slug}-donation`,
    organization: sanity.organizationName || "Organization to be confirmed",
    releaseTitle: albumTitle,
    contribution,
    period,
    basis: sanity.disclosure || basisLabel(sanity.calculationBasis),
    taxStatement: sanity.retailPurchaseDisclaimer || "This is a retail purchase, not a tax-deductible donation.",
    ...toVerifiable(sanity.verification),
  };
}

function basisLabel(basis: string | null | undefined): string {
  switch (basis) {
    case "purchasePrice":
      return "the purchase price";
    case "grossSales":
      return "gross sales";
    case "netProceeds":
      return "net proceeds";
    case "fixedAmountPerPurchase":
      return "each purchase";
    default:
      return "an unconfirmed basis";
  }
}

/** Normalizes a catalogue-list album (no tracks/credits payload). */
export function normalizeAlbumSummary(sanity: SanityAlbumSummary): Album {
  return normalizeAlbumCommon(sanity, {
    fullDescription: sanity.shortDescription ?? "",
    linerNotes: [],
    recordingNotes: null,
    tracks: [],
    featuredPreviewTrackId: null,
    credits: [],
    contributors: null,
    purchase: null,
    streamingLinks: null,
    donationCommitment: sanity.donationCommitment,
  });
}

/** Normalizes a full album detail payload. */
export function normalizeAlbumDetail(sanity: SanityAlbumDetail): Album {
  return normalizeAlbumCommon(sanity, {
    fullDescription: sanity.fullDescription ?? sanity.shortDescription ?? "",
    linerNotes: sanity.linerNotes,
    recordingNotes: sanity.recordingNotes,
    tracks: sanity.tracks,
    featuredPreviewTrackId: sanity.featuredPreviewTrackId,
    credits: sanity.credits,
    contributors: sanity.contributors,
    purchase: sanity.purchase,
    streamingLinks: sanity.streamingLinks,
    donationCommitment: sanity.donationCommitment,
  });
}

/**
 * Covers retouched for the site, by the Sanity asset each one replaces.
 * Uploading a different cover in Studio changes the asset, so the upload wins.
 */
const RETOUCHED_COVERS: Record<string, string> = {
  // Cafe Beeka, with smaller, dark gray lettering on the car.
  "image-f171716386f6b38ac4d329f0a0b3905152ad77a7-1030x1294-png": "/images/cafe-beeka-cover-2.jpg",
};

function withRetouchedCover(assetRef: string | undefined, cover: MediaAsset): MediaAsset {
  const src = assetRef ? RETOUCHED_COVERS[assetRef] : undefined;
  return src && cover.kind === "image" ? { ...cover, src } : cover;
}

function normalizeAlbumCommon(
  sanity: SanityAlbum,
  extra: {
    fullDescription: string;
    linerNotes: SanityAlbumDetail["linerNotes"];
    recordingNotes: SanityAlbumDetail["recordingNotes"];
    tracks: SanityAlbumDetail["tracks"];
    featuredPreviewTrackId: SanityAlbumDetail["featuredPreviewTrackId"];
    credits: SanityAlbumDetail["credits"];
    contributors: SanityAlbumDetail["contributors"];
    purchase: SanityAlbumDetail["purchase"];
    streamingLinks: SanityAlbumDetail["streamingLinks"];
    donationCommitment: SanityAlbumDetail["donationCommitment"];
  },
): Album {
  const slug = sanity.slug || sanity._id;
  const title = sanity.title ?? "Untitled album";
  const year = sanity.releaseYear ?? (sanity.releaseDate ? new Date(sanity.releaseDate).getFullYear() : 0);
  const formats = normalizeFormats(sanity.formats);
  const donation = normalizeDonationCommitment(slug, title, extra.donationCommitment);
  const tracks = normalizeTracks(extra.tracks);

  return {
    id: slug,
    slug,
    title,
    year,
    releaseDate: sanity.releaseDate
      ? new Date(sanity.releaseDate).toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : year
        ? String(year)
        : "Release date TBA",
    description: extra.fullDescription,
    linerNotes: (extra.linerNotes ?? []).filter((p): p is string => Boolean(p)),
    availability: AVAILABILITY_MAP[sanity.availability ?? "available"] ?? "available",
    formats,
    formatSummary: formats.map((f) => f.label).join(" · ") || "Format TBA",
    tracks,
    featuredPreviewTrackId: resolveFeaturedPreviewTrackId(tracks, extra.featuredPreviewTrackId),
    credits: normalizeCredits(extra.credits),
    contributors: normalizeContributors(extra.contributors),
    cover: withRetouchedCover(
      sanity.coverImage?.asset?._ref,
      toMediaAsset(sanity.coverImage, sanity.coverAlt, {
        treatment: "neutral",
        ratio: "4/5",
        fallbackLabel: `${title} album cover`,
      }),
    ),
    donationCommitmentId: donation?.id,
    donationCommitment: donation ?? undefined,
    purchase: normalizePurchase(extra.purchase),
    streaming: normalizeStreaming(extra.streamingLinks),
    ...toVerifiable(sanity.verification),
  };
}
