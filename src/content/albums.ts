import {
  albums as placeholderAlbums,
  albumSlugs as placeholderAlbumSlugs,
  featuredAlbum as placeholderFeaturedAlbum,
  getAlbumBySlug as getPlaceholderAlbumBySlug,
  relatedAlbums as placeholderRelatedAlbums,
} from "@/data";
import type { Album } from "@/data/types";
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
import { fetchFromSanity, getSanityClient } from "./fetch";
import { normalizeAlbumDetail, normalizeAlbumSummary } from "./normalize/album";

export async function getAlbums(): Promise<Album[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUMS_QUERY_RESULT>(ALBUMS_QUERY);
  });

  if (!sanity || sanity.length === 0) return placeholderAlbums;

  return sanity.map(normalizeAlbumSummary);
}

export async function getFeaturedAlbum(): Promise<Album> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<FEATURED_ALBUM_QUERY_RESULT>(FEATURED_ALBUM_QUERY);
  });

  return sanity ? normalizeAlbumDetail(sanity) : placeholderFeaturedAlbum;
}

export async function getAlbumSlugs(): Promise<string[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUM_SLUGS_QUERY_RESULT>(ALBUM_SLUGS_QUERY);
  });

  const slugs = sanity?.filter((slug): slug is string => Boolean(slug));
  return slugs && slugs.length > 0 ? slugs : placeholderAlbumSlugs;
}

export async function getAlbumBySlug(slug: string): Promise<Album | undefined> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ALBUM_BY_SLUG_QUERY_RESULT>(ALBUM_BY_SLUG_QUERY, { slug });
  });

  if (sanity) return normalizeAlbumDetail(sanity);

  // Sanity is configured but has no matching document (or is unconfigured) —
  // this is the "no seeded content for this slug" case, not necessarily a
  // real 404, so fall back to placeholder content keyed by the same slug.
  return getPlaceholderAlbumBySlug(slug);
}

export async function getRelatedAlbums(slug: string): Promise<Album[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<RELATED_ALBUMS_QUERY_RESULT>(RELATED_ALBUMS_QUERY, { slug });
  });

  if (sanity && sanity.length > 0) return sanity.map(normalizeAlbumSummary);

  return placeholderRelatedAlbums(slug);
}
