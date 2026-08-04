import { artists as placeholderArtists } from "@/data";
import type { Artist } from "@/data/types";
import { ARTIST_PROFILES_QUERY } from "@/sanity/lib/queries";
import type { ARTIST_PROFILES_QUERY_RESULT } from "@/sanity/types";
import { fetchFromSanity, getSanityClient } from "./fetch";
import { normalizeArtist } from "./normalize/artist";

export async function getArtists(): Promise<Artist[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<ARTIST_PROFILES_QUERY_RESULT>(ARTIST_PROFILES_QUERY);
  });

  if (!sanity || sanity.length === 0) return placeholderArtists;

  return sanity.map(normalizeArtist);
}
