import type { MediaAsset } from "./types";

/**
 * Homepage copy and media, taken from the approved v3 export.
 *
 * All of it is placeholder content. Nothing here is a confirmed biographical
 * claim; the "Together since" stat in particular is deliberately left as
 * "Placeholder year" rather than invented.
 */

export const heroContent = {
  eyebrow: "New release · The Long Room · 2025",
  headline: "Decades of rhythm. One continuing story.",
  lede: "Andre and Renee Beeka are a songwriting and performing partnership built on blues, rock, and soul — records cut live in the room, on stages and in studios, with the players they have worked beside for years.",
  primaryCta: { label: "Explore the Music", href: "/albums" },
  secondaryCta: { label: "Across the Years", href: "/across-the-years" },
  stats: [
    { label: "Recorded", value: "Live to tape" },
    { label: "Catalog", value: "Six releases" },
    { label: "Together since", value: "Placeholder year" },
  ],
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
  artworkCaption: "Artwork placeholder · 8 × 10 (4:5)",
};

export const listenContent = {
  eyebrow: "Listen",
  title: "Three previews, straight off the tape.",
  note: "Ninety-second excerpts. Nothing plays until you press play.",
};

export const partnershipContent = {
  eyebrow: "The partnership",
  title: "Two players who learned the songs on stage first.",
  body: "Andre plays keys and produces; Renee sings and writes. Both came up through working bands — long nights, borrowed gear, and the kind of arranging you only learn in front of an audience. The writing still happens fast and loud, then gets tested live before it ever gets recorded.",
  cta: { label: "Read the full story", href: "/about" },
  media: [
    {
      kind: "placeholder",
      label: "Hands on piano keys during a session",
      treatment: "bw",
      ratio: "4/5",
    },
    {
      kind: "placeholder",
      label: "Guitar and amplifier on stage",
      treatment: "stage",
      ratio: "4/5",
    },
  ] satisfies MediaAsset[],
};

export const yearsPreviewContent = {
  eyebrow: "Across the years",
  title: "A working history in blues, rock, and soul.",
  cta: { label: "See the full archive", href: "/across-the-years" },
};

export const contactSheetContent = {
  eyebrow: "Contact sheet",
  title: "Stages, sessions, and the hours between",
  cta: { label: "View the gallery", href: "/gallery" },
  caption:
    "Placeholder photography · mixed black and white, amber stage light, blue duotone, and archival treatments",
  /**
   * Five frames. The first spans two rows on desktop. Descriptions name the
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
    {
      kind: "placeholder",
      label: "Audience silhouettes from the stage",
      treatment: "blue",
      ratio: "4/5",
    },
  ] satisfies MediaAsset[],
};

export const pressPreviewContent = {
  title: "Press & stories",
  cta: { label: "Read everything", href: "/press" },
};

/**
 * Closing call to action. Deliberately form-free: no address is collected, so
 * the site needs no mailing-list provider, consent flow, or privacy handling.
 */
export const stayConnectedContent = {
  eyebrow: "Stay connected",
  title: "Keep close to the music.",
  body: "Explore the catalog, follow Andre and Renee, or get in touch about performances, press, licensing, and collaborations.",
  primaryCta: { label: "Explore the Albums", href: "/albums" },
  secondaryCta: { label: "Get in Touch", href: "/contact" },
};
