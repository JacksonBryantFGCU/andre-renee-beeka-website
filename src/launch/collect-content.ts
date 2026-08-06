/**
 * Gathers everything the content-readiness rules need, and runs them.
 *
 * Shared by `pnpm content:preflight` and `pnpm launch:preflight` so the two
 * commands can never report different content findings for the same mode.
 * The rules themselves stay in `content-readiness.ts`, which is pure and
 * unit-tested; this module is the I/O half.
 *
 * Read-only: it calls the site's own content layer, which issues published-
 * document GROQ reads and nothing else. No Stripe call, no R2 call, no
 * mutation, no third-party request.
 */
import {
  getAlbumBySlug,
  getAlbumSlugs,
  getAlbums,
  getArtists,
  getCollaborations,
  getGalleryCollections,
  getPressEntries,
  getSiteSettings,
} from "@/content";
import { collectTrackCommerceAudits } from "@/commerce/track-lookup-core";
import type { Album } from "@/data/types";
import { isSanityConfigured } from "@/sanity/lib/env-check";
import {
  evaluateAlbumReadiness,
  evaluateArtistReadiness,
  evaluateCollaborationReadiness,
  evaluateGalleryReadiness,
  evaluatePressReadiness,
  evaluateSiteReadiness,
} from "./content-readiness";
import type { Finding, PreflightMode } from "./findings";
import { evaluateTrackCommerceReadiness } from "./track-commerce-readiness";

export interface CollectedContent {
  findings: Finding[];
  /** Whether any published album has a track a visitor can actually play. */
  hasPlayablePreview: boolean;
  /** How many tracks across the catalogue are offered for individual purchase. */
  tracksOfferedIndividually: number;
  counts: {
    albums: number;
    artists: number;
    collaborations: number;
    galleryCollections: number;
    pressEntries: number;
  };
}

/**
 * Album *detail* documents, one per slug.
 *
 * The catalogue query returns summaries with no track payload (see
 * `normalizeAlbumSummary`), so preview and track checks would silently pass on
 * an empty list if this used `getAlbums()` alone. The catalogue is a handful
 * of documents, so fetching each detail is cheap and is the only way these
 * checks can be accurate.
 */
async function readAlbumDetails(): Promise<Album[]> {
  const slugs = Array.from(new Set(await getAlbumSlugs()));
  const details = await Promise.all(slugs.map((slug) => getAlbumBySlug(slug)));
  return details.filter((album): album is Album => Boolean(album));
}

export async function collectContentFindings(mode: PreflightMode): Promise<CollectedContent> {
  const [site, summaries, albums, artists, collaborations, gallery, press, trackAudits] =
    await Promise.all([
      getSiteSettings(),
      getAlbums(),
      readAlbumDetails(),
      getArtists(),
      getCollaborations(),
      getGalleryCollections(),
      getPressEntries(),
      // Sanitized booleans only — the private track configuration is read and
      // discarded inside the commerce layer. See `collectTrackCommerceAudits`.
      collectTrackCommerceAudits(),
    ]);

  const findings: Finding[] = [
    ...evaluateSiteReadiness(
      {
        settings: site.settings,
        socialLinks: site.socialLinks,
        contactEmail: site.contactEmail,
        sanityConfigured: isSanityConfigured(),
        publishedCounts: {
          albums: summaries.length,
          artists: artists.length,
          galleryImages: gallery.reduce((total, collection) => total + collection.images.length, 0),
          pressEntries: press.length,
        },
        siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
      },
      mode,
    ),
    ...albums.flatMap((album) => evaluateAlbumReadiness(album, mode)),
    ...artists.flatMap((artist) => evaluateArtistReadiness(artist, mode)),
    ...evaluateGalleryReadiness(gallery, mode),
    ...evaluatePressReadiness(press, mode),
    ...evaluateCollaborationReadiness(collaborations, mode),
    ...evaluateTrackCommerceReadiness(trackAudits, mode),
  ];

  return {
    findings,
    hasPlayablePreview: albums.some((album) => album.tracks.some((track) => track.previewUrl)),
    tracksOfferedIndividually: trackAudits.filter((audit) => audit.individualSaleEnabled).length,
    counts: {
      albums: albums.length,
      artists: artists.length,
      collaborations: collaborations.length,
      galleryCollections: gallery.length,
      pressEntries: press.length,
    },
  };
}
