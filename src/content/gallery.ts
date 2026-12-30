import { galleryCollections as placeholderGalleryCollections } from "@/data";
import type { GalleryCollection, GalleryImage } from "@/data/types";
import {
  FEATURED_GALLERY_IMAGES_QUERY,
  GALLERY_IMAGES_BY_CATEGORY_QUERY,
} from "@/sanity/lib/queries";
import type {
  FEATURED_GALLERY_IMAGES_QUERY_RESULT,
  GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT,
} from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import { groupGalleryImagesByCategory, normalizeGalleryImage } from "./normalize/gallery";

export async function getGalleryCollections(): Promise<GalleryCollection[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT>(
      GALLERY_IMAGES_BY_CATEGORY_QUERY,
      { category: null },
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (!sanity || sanity.length === 0) return placeholderGalleryCollections;

  return groupGalleryImagesByCategory(sanity);
}

export async function getGalleryImages(category?: string): Promise<GalleryImage[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT>(
      GALLERY_IMAGES_BY_CATEGORY_QUERY,
      { category: category ?? null },
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity && sanity.length > 0) return sanity.map(normalizeGalleryImage);

  const fallbackCollection = category
    ? placeholderGalleryCollections.find((c) => c.id === category)
    : undefined;

  if (fallbackCollection) return fallbackCollection.images;

  return placeholderGalleryCollections.flatMap((c) => c.images);
}

export async function getFeaturedGalleryImages(): Promise<GalleryImage[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<FEATURED_GALLERY_IMAGES_QUERY_RESULT>(
      FEATURED_GALLERY_IMAGES_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity && sanity.length > 0) return sanity.map(normalizeGalleryImage);

  return placeholderGalleryCollections.flatMap((c) => c.images).slice(0, 5);
}

/**
 * Photographs for the home page strip: the ones marked Featured first, then
 * the rest of the gallery in order. Never videos or placeholder frames.
 */
export async function getHomePagePhotos(): Promise<GalleryImage[]> {
  const [featured, all] = await Promise.all([getFeaturedGalleryImages(), getGalleryImages()]);
  const photos = [...featured, ...all].filter((item) => item.media.kind === "image" && !item.video);
  return [...new Map(photos.map((item) => [item.id, item])).values()];
}
