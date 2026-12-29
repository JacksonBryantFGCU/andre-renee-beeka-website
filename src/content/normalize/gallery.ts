import type { GalleryCollection, GalleryImage } from "@/data/types";
import type { GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT } from "@/sanity/types";
import { sanityImageAspect } from "@/sanity/lib/image";
import { toMediaAsset } from "./shared";

type SanityGalleryImage = GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT[number];

const CATEGORY_LABELS: Record<string, string> = {
  performance: "Performance",
  studio: "Studio",
  archive: "Archive",
  portraits: "Portraits",
  behindTheScenes: "Behind the Scenes",
  community: "Community",
  albumArtwork: "Album Artwork",
};

/** Fixed display order for gallery categories, per the approved design — not alphabetical or query order. */
const CATEGORY_ORDER = [
  "performance",
  "studio",
  "archive",
  "portraits",
  "behindTheScenes",
  "community",
  "albumArtwork",
];

export function normalizeGalleryImage(sanity: SanityGalleryImage): GalleryImage {
  const isVideo = sanity.mediaType === "video";
  const media = toMediaAsset(sanity.image, sanity.altText, {
    treatment: "neutral",
    ratio: "4/5",
    fallbackLabel:
      (isVideo && sanity.altText) || sanity.title || (isVideo ? "Gallery video" : "Gallery photo"),
    caption: sanity.caption ?? undefined,
    credit: sanity.credit || sanity.photographer || undefined,
  });
  // The shape comes from the uploaded file itself, never from an editor's
  // choice, so a frame always fits what is in it.
  const aspect = media.kind === "image" ? sanityImageAspect(sanity.image) : undefined;

  return {
    id: sanity.slug || sanity._id,
    media,
    // Until the browser has measured a video with no cover image, assume the
    // most common video shape.
    aspect: aspect ?? (isVideo ? 16 / 9 : undefined),
    ...(isVideo && sanity.videoUrl ? { video: { src: sanity.videoUrl } } : {}),
  };
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function groupGalleryImagesByCategory(images: SanityGalleryImage[]): GalleryCollection[] {
  const byCategory = new Map<string, SanityGalleryImage[]>();

  for (const image of images) {
    const category = image.category ?? "archive";
    const bucket = byCategory.get(category) ?? [];
    bucket.push(image);
    byCategory.set(category, bucket);
  }

  return Array.from(byCategory.entries())
    .map(([category, categoryImages]) => ({
      id: category,
      name: categoryLabel(category),
      images: categoryImages
        .slice()
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map(normalizeGalleryImage),
    }))
    // Only categories with at least one usable item render at all, and the
    // ones the design recognizes always appear in the same fixed order
    // (unrecognized/custom categories, if any, sort after — alphabetically —
    // rather than being dropped).
    .filter((collection) => collection.images.length > 0)
    .sort((a, b) => {
      const orderA = CATEGORY_ORDER.indexOf(a.id);
      const orderB = CATEGORY_ORDER.indexOf(b.id);
      if (orderA === -1 && orderB === -1) return a.id.localeCompare(b.id);
      if (orderA === -1) return 1;
      if (orderB === -1) return -1;
      return orderA - orderB;
    });
}
