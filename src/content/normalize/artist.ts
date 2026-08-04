import type { Artist, Quote } from "@/data/types";
import type { ARTIST_PROFILES_QUERY_RESULT } from "@/sanity/types";
import { toMediaAsset, toVerifiable } from "./shared";

type SanityArtist = ARTIST_PROFILES_QUERY_RESULT[number];

export function normalizeArtist(sanity: SanityArtist): Artist {
  const biography = (sanity.fullBiography ?? []).filter((p): p is string => Boolean(p));

  return {
    id: sanity.slug || sanity.profileType || sanity._id,
    name: sanity.name ?? "Untitled artist",
    role: sanity.role ?? "",
    biography: biography.length > 0 ? biography : sanity.shortBiography ? [sanity.shortBiography] : [],
    portrait: toMediaAsset(sanity.portrait, sanity.portraitAlt, {
      treatment: "neutral",
      ratio: "4/5",
      fallbackLabel: `${sanity.name ?? "Artist"} portrait`,
    }),
    ...toVerifiable(sanity.verification),
  };
}

export function normalizeFeaturedQuote(sanity: SanityArtist): Quote | null {
  const quote = sanity.featuredQuote;
  if (!quote?.text) return null;

  return {
    id: `${sanity.slug ?? sanity._id}-quote`,
    text: quote.text,
    attribution: quote.attribution ?? sanity.name ?? "",
    ...toVerifiable(quote.verification),
  };
}
