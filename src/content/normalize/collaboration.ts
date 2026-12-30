import type { Collaboration, CollaborationRelationship } from "@/data/types";
import type { COLLABORATIONS_QUERY_RESULT } from "@/sanity/types";
import { toMediaAsset, toVerifiable } from "./shared";

type SanityCollaboration = COLLABORATIONS_QUERY_RESULT[number];

const RELATIONSHIP_MAP: Record<string, CollaborationRelationship> = {
  performedWith: "Performed with",
  recordedWith: "Recorded with",
  touredWith: "Toured with",
  sharedBill: "Shared the bill with",
  collaboratedWith: "Collaborated with",
  // The UI's relationship label set has no distinct "unconfirmed" wording of
  // its own — the existing placeholder pattern relies on `verification`
  // instead. We still force verification below so these never read as fact.
  unconfirmed: "Collaborated with",
  other: "Collaborated with",
};

/** Drops empty text and the sample wording `scripts/seed.ts` put in Studio. */
function realText(value: string | null | undefined): string | undefined {
  if (!value?.trim() || /placeholder (era|relationship)/i.test(value)) return undefined;
  return value;
}

/** Paragraphs are separated by an empty line, as the Studio field asks. */
function toParagraphs(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function normalizeCollaboration(sanity: SanityCollaboration): Collaboration {
  const relationshipType = sanity.relationshipType ?? "unconfirmed";
  const verifiable = toVerifiable(sanity.verification);

  return {
    id: sanity.slug || sanity._id,
    name: sanity.name ?? "Unnamed",
    era: realText(sanity.eraLabel) ?? (sanity.startYear ? String(sanity.startYear) : ""),
    relationship: RELATIONSHIP_MAP[relationshipType] ?? "Collaborated with",
    // An unconfirmed relationship type can never present as verified, even if
    // the verification object was mistakenly marked otherwise.
    verification: relationshipType === "unconfirmed" ? "unverified" : verifiable.verification,
    verificationNote:
      relationshipType === "unconfirmed"
        ? verifiable.verificationNote || "The exact relationship has not been confirmed by the artists."
        : verifiable.verificationNote,
    description: realText(sanity.relationshipDescription),
    image: sanity.image?.asset
      ? toMediaAsset(sanity.image, sanity.imageAlt || sanity.name || "Artist", {
          ratio: "4/5",
          fallbackLabel: sanity.name ?? "Artist",
        })
      : undefined,
    bio: toParagraphs(sanity.bio),
    article: toParagraphs(sanity.article),
    articleLinks: [...(sanity.articleLinks ?? []), { title: null, url: sanity.articleUrl }].flatMap(
      ({ title, url }) => (url ? [{ title: title?.trim() ? title : undefined, url }] : []),
    ),
  };
}
