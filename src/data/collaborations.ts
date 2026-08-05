import type { Collaboration, MediaAsset } from "./types";

const PENDING =
  "Reference material only. The artists must confirm the exact relationship, dates, and any restrictions before publication. Nothing here implies endorsement.";

/**
 * "Across the Years" entries.
 *
 * These name real public figures and are ALL unverified. The UI must keep the
 * "to be confirmed" labelling on every entry.
 */
export const collaborations: Collaboration[] = [
  { id: "mandrill", name: "Mandrill", era: "Placeholder era", relationship: "Performed with", verification: "unverified", verificationNote: PENDING },
  { id: "santana", name: "Santana", era: "Placeholder era", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "kool-and-the-gang", name: "Kool & the Gang", era: "Placeholder era", relationship: "Performed with", verification: "unverified", verificationNote: PENDING },
  { id: "leon-russell", name: "Leon Russell", era: "Placeholder era", relationship: "Recorded with", verification: "unverified", verificationNote: PENDING },
  { id: "bb-king", name: "B.B. King", era: "Placeholder era", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "john-entwistle", name: "John Entwistle", era: "Placeholder era", relationship: "Collaborated with", verification: "unverified", verificationNote: PENDING },
  { id: "gregg-allman", name: "Gregg Allman", era: "Placeholder era", relationship: "Toured with", verification: "unverified", verificationNote: PENDING },
  { id: "eric-clapton", name: "Eric Clapton", era: "Placeholder era", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "pete-townshend", name: "Pete Townshend", era: "Placeholder era", relationship: "Collaborated with", verification: "unverified", verificationNote: PENDING },
];

/** Standing disclaimer shown alongside any listing of the above. */
export const collaborationDisclaimer =
  "Names shown are reference material only. Each entry requires the artists' confirmation of the exact relationship — performed with, recorded with, toured with, shared the bill with, or collaborated with — before publication. Nothing here implies endorsement.";

/** /across-the-years page header, from the approved v3 archive page. */
export const yearsIntro = {
  eyebrow: "The archive",
  title: "Across the Years",
  body: "A working history of the rooms, stages, and sessions Andre and Renee have been part of. Presented as an archive under review — every entry needs the artists' confirmation before it goes live.",
  media: {
    kind: "placeholder",
    label: "Archival contact sheet of session photographs",
    treatment: "archive",
    ratio: "4/3",
    caption: "Contact sheet placeholder · archival treatment",
  } satisfies MediaAsset,
};

export const yearsArchiveSection = {
  title: "Musical contexts",
  /** Sits beside the heading. Not decoration — it is the page's core caveat. */
  status: "All entries pending confirmation",
  /** Column headings, announced to assistive technology only. */
  columns: { era: "Era", name: "Name", relationship: "Relationship" },
};

export const yearsRoadCaseSection = {
  title: "From the road cases",
  subtitle:
    "Handwritten lyrics · session notes · old equipment · tour ephemera",
};

export const yearsMeta = {
  title: "Across the Years | Andre & Renee Beeka",
  description:
    "An archive of musical contexts under review. Every entry is unconfirmed reference material and implies no endorsement or association.",
};

/**
 * Per-entry status line.
 *
 * Rendered next to every name. The relationship verb itself is unverified, so
 * it is never published as a standalone claim.
 */
export const collaborationPendingLabel = "to be confirmed";

export const collaborationEditorialNote =
  "The names above are reference material supplied for design purposes. Before publication, each requires the artists to confirm the exact nature of the relationship — performed with, recorded with, toured with, shared the bill with, or collaborated with — along with dates and any restrictions. Nothing on this page implies endorsement, friendship, or an ongoing association.";
