import type { MediaAsset, MediaRatio, MediaTreatment, Verifiable } from "@/data/types";
import { sanityImageUrl } from "@/sanity/lib/image";

type SanityVerification = {
  status?: "unverified" | "verified" | null;
  note?: string | null;
} | null | undefined;

/**
 * Normalizes a Sanity verification object to the UI's `Verifiable` contract.
 * Missing or malformed verification data always defaults to `unverified` —
 * content must never render as confirmed by omission.
 */
export function toVerifiable(verification: SanityVerification): Verifiable {
  return {
    verification: verification?.status === "verified" ? "verified" : "unverified",
    verificationNote: verification?.note ?? undefined,
  };
}

type SanityImageRef = {
  asset?: { _ref?: string; _id?: string } | null;
  hotspot?: unknown;
  crop?: unknown;
} | null | undefined;

const ASPECT_RATIO_MAP: Record<string, MediaRatio> = {
  "4:5": "4/5",
  "3:2": "3/2",
  "4:3": "4/3",
  "16:9": "16/9",
  "1:1": "1/1",
};

const TREATMENT_MAP: Record<string, MediaTreatment> = {
  natural: "neutral",
  blackAndWhite: "bw",
  blue: "blue",
  coolStageLight: "stage",
  archival: "archive",
};

export function toMediaRatio(aspectRatio: string | null | undefined, fallback: MediaRatio = "4/5"): MediaRatio {
  if (!aspectRatio) return fallback;
  return ASPECT_RATIO_MAP[aspectRatio] ?? fallback;
}

export function toMediaTreatment(treatment: string | null | undefined, fallback: MediaTreatment = "neutral"): MediaTreatment {
  if (!treatment) return fallback;
  return TREATMENT_MAP[treatment] ?? fallback;
}

/**
 * Converts a Sanity image field into the UI's `MediaAsset` contract. Falls
 * back to a labeled placeholder frame when no image asset or alt text has
 * been supplied yet, so an incomplete prototype document still renders.
 */
export function toMediaAsset(
  image: SanityImageRef,
  alt: string | null | undefined,
  options: {
    ratio?: MediaRatio;
    treatment?: MediaTreatment;
    fallbackLabel: string;
    caption?: string;
    credit?: string;
  },
): MediaAsset {
  const ratio = options.ratio ?? "4/5";
  const url = image?.asset ? sanityImageUrl(image, { width: 1600 }) : undefined;

  if (url && alt) {
    return {
      kind: "image",
      src: url,
      alt,
      ratio,
      caption: options.caption,
      credit: options.credit,
    };
  }

  return {
    kind: "placeholder",
    label: options.fallbackLabel,
    treatment: options.treatment ?? "neutral",
    ratio,
    caption: options.caption,
    credit: options.credit,
  };
}
