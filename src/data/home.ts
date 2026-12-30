import type { MediaAsset } from "./types";

/**
 * Homepage copy and media, taken from the approved v3 export.
 *
 * All of it is placeholder content. Nothing here is a confirmed biographical
 * claim.
 */

export const heroContent = {
  eyebrow: "New release · The Long Room · 2025",
  headline: "Decades of rhythm. One continuing story.",
  lede: "Andre and Renee Beeka are a songwriting and performing partnership built on blues, rock, and soul — records cut live in the room, on stages and in studios, with the players they have worked beside for years.",
  primaryCta: { label: "Explore the Music", href: "/albums" },
  secondaryCta: { label: "View the Gallery", href: "/gallery" },
  media: {
    kind: "placeholder",
    label: "Andre and Renee performing under stage lighting",
    treatment: "blue",
    ratio: "4/5",
    caption: "Placeholder photograph — live set, blue duotone treatment",
  } satisfies MediaAsset,
};

export const featuredContent = {
  eyebrow: "Featured release",
  /** Metadata line under the album title. */
  meta: "2025 · 11 tracks · Vinyl · CD · Digital · From $12",
  description:
    "Eleven songs cut live over nine days in a rented hall — full band, two ribbon microphones, and almost no overdubs. The record the duo had been circling for years.",
};

export const contactSheetContent = {
  eyebrow: "Contact sheet",
  title: "Stages, sessions, and the hours between",
  cta: { label: "View the gallery", href: "/gallery" },
  /**
   * Four frames, shown until the gallery has enough photographs. Descriptions name the
   * lighting of the photograph to be shot — they are not interface colours.
   */
  media: [
    {
      kind: "placeholder",
      label: "Full band mid-set, high-contrast black and white",
      treatment: "bw",
      ratio: "4/5",
    },
    {
      kind: "placeholder",
      label: "Vocal microphone under amber stage light",
      treatment: "stage",
      ratio: "4/5",
    },
    {
      kind: "placeholder",
      label: "Mixing console during tracking",
      treatment: "archive",
      ratio: "4/5",
    },
    {
      kind: "placeholder",
      label: "Drum kit in the live room",
      treatment: "bw",
      ratio: "4/5",
    },
  ] satisfies MediaAsset[],
};

export const pressPreviewContent = {
  title: "Press & stories",
  cta: { label: "Read everything", href: "/press" },
};
