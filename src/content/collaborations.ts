import { collaborations as placeholderCollaborations } from "@/data";
import type { Collaboration } from "@/data/types";
import { COLLABORATIONS_QUERY, FEATURED_COLLABORATIONS_QUERY } from "@/sanity/lib/queries";
import type { COLLABORATIONS_QUERY_RESULT, FEATURED_COLLABORATIONS_QUERY_RESULT } from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import { normalizeCollaboration } from "./normalize/collaboration";

export async function getCollaborations(): Promise<Collaboration[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<COLLABORATIONS_QUERY_RESULT>(
      COLLABORATIONS_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (!sanity || sanity.length === 0) return placeholderCollaborations;

  return sanity.map(normalizeCollaboration);
}

export async function getFeaturedCollaborations(): Promise<Collaboration[]> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<FEATURED_COLLABORATIONS_QUERY_RESULT>(
      FEATURED_COLLABORATIONS_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  if (sanity && sanity.length > 0) return sanity.map(normalizeCollaboration);

  // No featured flag has been set in Studio yet — fall back to the first few
  // placeholder entries rather than an empty section.
  return placeholderCollaborations.slice(0, 4);
}
