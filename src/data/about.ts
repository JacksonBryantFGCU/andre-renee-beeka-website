import type { MediaAsset } from "./types";

/**
 * /about copy and media, taken from the approved v3 Story page.
 *
 * Everything here is placeholder content. No biography, date, role, or career
 * statement below has been confirmed by the artists — the page keeps that
 * status visible rather than presenting any of it as fact.
 */

export const aboutHero = {
  eyebrow: "Our story",
  headline: "Built on stages, finished on tape.",
  lede: "Andre and Renee Beeka have written, played, and recorded together for decades — through working bands, session calls, and six records of their own.",
  media: {
    kind: "placeholder",
    label: "Portrait of Andre and Renee Beeka",
    treatment: "bw",
    ratio: "4/5",
    caption: "Placeholder portrait",
    credit: "credit placeholder",
  } satisfies MediaAsset,
};

/** Standing marker beneath the shared biography. */
export const aboutBiographyNote =
  "Placeholder biography — awaiting confirmation from the artists";

/**
 * Accessible name for the biography section.
 *
 * The approved design shows this block without a visible heading, so it is
 * exposed to assistive technology only rather than inventing page furniture.
 */
export const aboutBiographyHeading = "Andre and Renee Beeka";

/** Section heading for the press preview at the foot of the page. */
export const aboutPressSection = {
  title: "Press & stories",
  note: "Written here, plus coverage elsewhere · external ↗",
  cta: { label: "Read everything", href: "/press" },
};

export const aboutMeta = {
  title: "Our Story | Andre & Renee Beeka",
  description:
    "How Andre and Renee Beeka write, rehearse, and record together — a placeholder biography pending the artists' confirmation.",
};
