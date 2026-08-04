import type { PressCategory, PressItem } from "@/data/types";
import type { PRESS_ENTRIES_QUERY_RESULT, PRESS_ENTRY_BY_SLUG_QUERY_RESULT } from "@/sanity/types";
import { toMediaAsset, toVerifiable } from "./shared";

// Based on the unfiltered list query so it also accepts the featured query's
// result, whose `featured` field is narrowed to the literal `true`.
type SanityPressSummary = PRESS_ENTRIES_QUERY_RESULT[number];
type SanityPressDetail = NonNullable<PRESS_ENTRY_BY_SLUG_QUERY_RESULT>;
type SanityPressEntry = SanityPressSummary | SanityPressDetail;

const CATEGORY_MAP: Record<string, PressCategory> = {
  story: "Session notes",
  press: "Press",
  interview: "Interview",
  review: "Review",
  news: "News",
};

function formatDate(publishedAt: string | null | undefined): string {
  if (!publishedAt) return "Date TBA";
  return new Date(publishedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function normalizePressEntry(sanity: SanityPressEntry): PressItem {
  const external = Boolean(sanity.externalUrl);
  const source = external
    ? sanity.publicationName || "External source"
    : sanity.authorName
      ? `By ${sanity.authorName}`
      : sanity.publicationName || "Andre & Renee Beeka";

  return {
    id: sanity.slug || sanity._id,
    slug: sanity.slug || sanity._id,
    category: CATEGORY_MAP[sanity.entryType ?? "press"] ?? "Press",
    date: formatDate(sanity.publishedAt),
    title: sanity.title ?? "Untitled",
    excerpt: sanity.excerpt ?? "",
    source,
    external,
    href: sanity.externalUrl ?? undefined,
    image: toMediaAsset(sanity.coverImage, sanity.coverAlt, {
      treatment: "bw",
      ratio: "3/2",
      fallbackLabel: sanity.title ?? "Press photo",
    }),
    ...toVerifiable(sanity.verification),
  };
}
