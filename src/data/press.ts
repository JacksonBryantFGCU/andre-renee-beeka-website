import type { MediaAsset, PressItem } from "./types";

function image(label: string): MediaAsset {
  return { kind: "placeholder", label, treatment: "bw", ratio: "3/2" };
}

const PENDING = "Placeholder editorial content written for the design prototype.";

export const pressItems: PressItem[] = [
  {
    id: "session",
    slug: "nine-days-one-room-no-click-track",
    category: "Story",
    date: "Jun 2026",
    title: "Nine days, one room, no click track",
    excerpt: "Why the band cut the record live and what that cost in takes.",
    source: "By Renee Beeka",
    external: false,
    image: image("Nine days, one room, no click track"),
    verification: "unverified",
    verificationNote: PENDING,
  },
  {
    id: "interview",
    slug: "the-long-apprenticeship",
    category: "Interview",
    date: "May 2026",
    title: "The long apprenticeship",
    excerpt:
      "A conversation about working bands, session calls, and learning arrangements on stage.",
    source: "Field & Hollow",
    external: true,
    image: image("The long apprenticeship"),
    verification: "unverified",
    verificationNote: PENDING,
  },
  {
    id: "review",
    slug: "a-rhythm-section-with-nothing-to-prove",
    category: "Review",
    date: "Mar 2026",
    title: "“A rhythm section with nothing to prove”",
    excerpt:
      "A four-star review of The Long Room, praising the restraint of the arrangements.",
    source: "The Quiet Review",
    external: true,
    image: image("A rhythm section with nothing to prove"),
    verification: "unverified",
    verificationNote: PENDING,
  },
  {
    id: "stage",
    slug: "why-the-song-goes-on-stage-before-the-studio",
    category: "Story",
    date: "Mar 2026",
    title: "Why the song goes on stage before the studio",
    excerpt: "Every song is played for an audience before anyone presses record.",
    source: "By Andre Beeka",
    external: false,
    image: image("Why the song goes on stage before the studio"),
    verification: "unverified",
    verificationNote: PENDING,
  },
  {
    id: "workshop",
    slug: "spring-workshops-open-for-registration",
    category: "News",
    date: "Feb 2026",
    title: "Spring workshops open for registration",
    excerpt: "Two free songwriting and arranging sessions, twelve places each.",
    source: "Andre & Renee Beeka",
    external: false,
    image: image("Spring workshops open for registration"),
    verification: "unverified",
    verificationNote: PENDING,
  },
  {
    id: "list",
    slug: "ten-records-that-carried-the-year",
    category: "Press",
    date: "Nov 2025",
    title: "Ten records that carried the year",
    excerpt: "The Long Room appears at number four in an end-of-year list.",
    source: "Northline Magazine",
    external: true,
    image: image("Ten records that carried the year"),
    verification: "unverified",
    verificationNote: PENDING,
  },
];

export const featuredPressItems = pressItems.slice(0, 3);

/** The six entries the approved Story page shows beneath the biography. */
export const aboutPressItems = pressItems.slice(0, 6);

/** /press page header, matching the v3 page-header treatment. */
export const pressIntro = {
  eyebrow: "Press & stories",
  title: "Written here, and covered elsewhere.",
  body: "Session notes and news from Andre and Renee, alongside interviews, reviews, and listings published by other people.",
  /** Sits beside the grid heading in the approved design. */
  note: "Written here, plus coverage elsewhere · external ↗",
};

/**
 * Shown in place of a link on entries with no destination yet.
 *
 * External articles have no live URL in the prototype, and no `/press/[slug]`
 * route exists, so those cards stay inert rather than pointing at `#`.
 */
export const pressUnavailableLabel = "Full article not yet available";
