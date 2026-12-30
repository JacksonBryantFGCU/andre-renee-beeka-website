import { collaborations as placeholderCollaborations } from "@/data";
import type { Collaboration } from "@/data/types";
import { COLLABORATIONS_QUERY } from "@/sanity/lib/queries";
import type { COLLABORATIONS_QUERY_RESULT } from "@/sanity/types";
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
