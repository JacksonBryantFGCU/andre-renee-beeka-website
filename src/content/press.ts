import { featuredPressItems as placeholderFeaturedPressItems, pressItems as placeholderPressItems } from "@/data";
import type { PressItem } from "@/data/types";
import {
  FEATURED_PRESS_ENTRIES_QUERY,
  PRESS_ENTRIES_QUERY,
  PRESS_ENTRY_BY_SLUG_QUERY,
} from "@/sanity/lib/queries";
import type {
  FEATURED_PRESS_ENTRIES_QUERY_RESULT,
  PRESS_ENTRIES_QUERY_RESULT,
  PRESS_ENTRY_BY_SLUG_QUERY_RESULT,
} from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import { normalizePressEntry } from "./normalize/press";

export async function getPressEntries(): Promise<PressItem[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<PRESS_ENTRIES_QUERY_RESULT>(
      PRESS_ENTRIES_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (!sanity || sanity.length === 0) return placeholderPressItems;

  return sanity.map(normalizePressEntry);
}

export async function getFeaturedPressEntries(): Promise<PressItem[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<FEATURED_PRESS_ENTRIES_QUERY_RESULT>(
      FEATURED_PRESS_ENTRIES_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity && sanity.length > 0) return sanity.map(normalizePressEntry);

  return placeholderFeaturedPressItems;
}

export async function getPressEntryBySlug(slug: string): Promise<PressItem | undefined> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<PRESS_ENTRY_BY_SLUG_QUERY_RESULT>(
      PRESS_ENTRY_BY_SLUG_QUERY,
      { slug },
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity) return normalizePressEntry(sanity);

  return placeholderPressItems.find((item) => item.slug === slug);
}
