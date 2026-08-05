import {
  albums as placeholderAlbums,
  albumSlugs as placeholderAlbumSlugs,
  featuredAlbum as placeholderFeaturedAlbum,
  getAlbumBySlug as getPlaceholderAlbumBySlug,
  relatedAlbums as placeholderRelatedAlbums,
} from "@/data";
import type { Album } from "@/data/types";
import { isSanityConfigured } from "@/sanity/lib/env-check";
import {
  ALBUM_BY_SLUG_QUERY,
  ALBUM_SLUGS_QUERY,
  ALBUMS_QUERY,
  FEATURED_ALBUM_QUERY,
  RELATED_ALBUMS_QUERY,
} from "@/sanity/lib/queries";
import type {
  ALBUM_BY_SLUG_QUERY_RESULT,
  ALBUM_SLUGS_QUERY_RESULT,
  ALBUMS_QUERY_RESULT,
  FEATURED_ALBUM_QUERY_RESULT,
  RELATED_ALBUMS_QUERY_RESULT,
} from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import { normalizeAlbumDetail, normalizeAlbumSummary } from "./normalize/album";

/**
 * Development-only trace of the source-selection decision for a single
 * album fetch — which branch of the Sanity/fallback logic was taken, and
 * why. Never runs in production; never logs document bodies.
 */
function logAlbumSource(info: {
  slug: string;
  source: "sanity" | "fallback" | "missing";
  id?: string;
  updatedAt?: string | null;
  normalized?: boolean;
  reason?: string;
}) {
  if (process.env.NODE_ENV === "production") return;

  const parts = [`slug=${info.slug}`, `source=${info.source}`];
  if (info.id) parts.push(`id=${info.id}`);
  if (info.updatedAt) parts.push(`updatedAt=${info.updatedAt}`);
  if (info.normalized !== undefined) parts.push(`normalized=${info.normalized}`);
  if (info.reason) parts.push(`reason=${info.reason}`);

  console.log(`[content:album] ${parts.join(" ")}`);
}

export async function getAlbums(): Promise<Album[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUMS_QUERY_RESULT>(ALBUMS_QUERY, {}, { next: { revalidate: REVALIDATE_SECONDS } });
  });

  if (!sanity || sanity.length === 0) return placeholderAlbums;

  // The schema has no explicit "display order" field, so sort by release
  // year (newest first) and fall back to title — never raw document order,
  // which GROQ does not otherwise guarantee is stable.
  return sanity
    .map(normalizeAlbumSummary)
    .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
}

export async function getFeaturedAlbum(): Promise<Album> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<FEATURED_ALBUM_QUERY_RESULT>(
      FEATURED_ALBUM_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  return sanity ? normalizeAlbumDetail(sanity) : placeholderFeaturedAlbum;
}

export async function getAlbumSlugs(): Promise<string[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUM_SLUGS_QUERY_RESULT>(
      ALBUM_SLUGS_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  const slugs = sanity?.filter((slug): slug is string => Boolean(slug));
  return slugs && slugs.length > 0 ? slugs : placeholderAlbumSlugs;
}

export async function getAlbumBySlug(slug: string): Promise<Album | undefined> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUM_BY_SLUG_QUERY_RESULT>(
      ALBUM_BY_SLUG_QUERY,
      { slug },
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity) {
    const album = normalizeAlbumDetail(sanity);
    logAlbumSource({
      slug,
      source: "sanity",
      id: sanity._id,
      updatedAt: sanity._updatedAt,
      normalized: Boolean(album.title && album.slug),
    });
    return album;
  }

  // Sanity is configured but has no matching document (or is unconfigured) —
  // this is the "no seeded content for this slug" case, not necessarily a
  // real 404, so fall back to placeholder content keyed by the same slug.
  const placeholder = getPlaceholderAlbumBySlug(slug);
  logAlbumSource({
    slug,
    source: placeholder ? "fallback" : "missing",
    reason: isSanityConfigured() ? "no-published-document-for-slug" : "sanity-unconfigured",
  });
  return placeholder;
}

export async function getRelatedAlbums(slug: string): Promise<Album[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<RELATED_ALBUMS_QUERY_RESULT>(
      RELATED_ALBUMS_QUERY,
      { slug },
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  // Guard against a related-album reference whose target has no slug — a
  // card with no valid slug must not generate a detail link, so it's
  // dropped from this list rather than rendered.
  const withSlug = sanity?.filter((a) => Boolean(a.slug));
  if (withSlug && withSlug.length > 0) return withSlug.map(normalizeAlbumSummary);

  return placeholderRelatedAlbums(slug);
}
