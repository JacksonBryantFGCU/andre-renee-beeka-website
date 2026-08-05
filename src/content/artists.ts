import { artists as placeholderArtists, partnershipBiography as placeholderPartnershipBiography, quotes as placeholderQuotes } from "@/data";
import type { Artist, Quote } from "@/data/types";
import { ARTIST_PROFILES_QUERY } from "@/sanity/lib/queries";
import type { ARTIST_PROFILES_QUERY_RESULT } from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import { normalizeArtist, normalizeFeaturedQuote } from "./normalize/artist";

async function fetchArtistProfiles(): Promise<ARTIST_PROFILES_QUERY_RESULT | null> {
  return fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ARTIST_PROFILES_QUERY_RESULT>(
      ARTIST_PROFILES_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });
}

/** The individual (non-duo) artist profiles — Andre and Renee's own portraits/bios. */
export async function getArtists(): Promise<Artist[]> {
  const sanity = await fetchArtistProfiles();
  const individuals = sanity?.filter((a) => a.profileType !== "duo");

  if (!individuals || individuals.length === 0) return placeholderArtists;

  return individuals.map(normalizeArtist);
}

/**
 * The shared duo biography (paragraphs), sourced from the `artistProfile`
 * document with `profileType: "duo"`, if one has been entered in Studio.
 */
export async function getPartnershipBiography(): Promise<string[]> {
  const sanity = await fetchArtistProfiles();
  const duo = sanity?.find((a) => a.profileType === "duo");
  const biography = duo ? normalizeArtist(duo).biography : [];

  return biography.length > 0 ? biography : placeholderPartnershipBiography;
}

/**
 * Featured quotes pulled from every artist profile's `featuredQuote`. The
 * homepage and /about index into specific positions (first quote, second
 * quote), so an incomplete set falls back to the full placeholder list
 * wholesale rather than mixing sourced and placeholder quotes.
 */
export async function getQuotes(): Promise<Quote[]> {
  const sanity = await fetchArtistProfiles();
  const quotes = (sanity ?? [])
    .map(normalizeFeaturedQuote)
    .filter((q): q is Quote => q !== null);

  return quotes.length >= 2 ? quotes : placeholderQuotes;
}
