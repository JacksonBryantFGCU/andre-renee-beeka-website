import type { GalleryCollection, GalleryImage } from "@/data/types";
import type { GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT } from "@/sanity/types";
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

/** Wide grid tiles are a display heuristic based on the photo's aspect ratio. */
const WIDE_ASPECT_RATIOS = new Set(["16:9", "3:2"]);

export function normalizeGalleryImage(sanity: SanityGalleryImage): GalleryImage {
  return {
    id: sanity.slug || sanity._id,
    wide: WIDE_ASPECT_RATIOS.has(sanity.aspectRatio ?? ""),
    media: toMediaAsset(sanity.image, sanity.altText, {
      treatment: "neutral",
      ratio: "4/5",
      fallbackLabel: sanity.title ?? "Gallery photo",
      caption: sanity.caption ?? undefined,
      credit: sanity.credit || sanity.photographer || undefined,
    }),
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

  return Array.from(byCategory.entries()).map(([category, categoryImages]) => ({
    id: category,
    name: categoryLabel(category),
    images: categoryImages
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map(normalizeGalleryImage),
  }));
}
