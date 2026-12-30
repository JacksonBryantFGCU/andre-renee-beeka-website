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

/**
 * Photos taken off the Artists page at the owners' request, by Sanity asset.
 * They are still attached to the entries in Studio. Any other photo shows, so
 * uploading a replacement is all it takes to bring a picture back.
 */
const REMOVED_PHOTOS = new Set([
  "image-018a516e919b8f1d4bfb56c9bc418a46aa8a3682-4032x3024-jpg",
  "image-0919f574f0518a5b34e48c8c79c62c19c88e5e8a-1538x2167-jpg",
  "image-d6b655f2c9d1b5b3ac6d600b7dbf28787cc1f141-1300x987-jpg",
  "image-28ab285d681a826e3c4b52d0f8393e9cc2cf9454-1125x1390-jpg",
  "image-4de53ad1a784bf16a15944f9d0dfb8c3b2da8155-960x1200-jpg",
  "image-aa8017ae0e7bb66346187552be7293a385772b90-612x403-jpg",
  "image-937ac34920f421ee1ceffc2b68d8e658fc558cc0-341x540-jpg",
  "image-dd2a29e99e92ca5ea403a3c7972ce1a8c49a3d47-640x440-jpg",
  "image-3a868f912f91fe6fe924b60f7388337b8690ae2a-203x238-jpg",
  "image-7290d1269ce4f66c6234d53235bf097af45f064e-213x236-jpg",
]);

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
    image: sanity.image?.asset && !REMOVED_PHOTOS.has(sanity.image.asset._ref)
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
