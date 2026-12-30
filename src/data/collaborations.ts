import type { Collaboration } from "./types";

const PENDING =
  "Reference material only. The artists must confirm the exact relationship, dates, and any restrictions before publication. Nothing here implies endorsement.";

/**
 * Musicians on the Artists page.
 *
 * These name real public figures and are ALL unverified. The UI must keep the
 * "to be confirmed" labelling on every entry.
 */
export const collaborations: Collaboration[] = [
  { id: "mandrill", name: "Mandrill", era: "", relationship: "Performed with", verification: "unverified", verificationNote: PENDING },
  { id: "santana", name: "Santana", era: "", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "kool-and-the-gang", name: "Kool & the Gang", era: "", relationship: "Performed with", verification: "unverified", verificationNote: PENDING },
  { id: "leon-russell", name: "Leon Russell", era: "", relationship: "Recorded with", verification: "unverified", verificationNote: PENDING },
  { id: "bb-king", name: "B.B. King", era: "", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "john-entwistle", name: "John Entwistle", era: "", relationship: "Collaborated with", verification: "unverified", verificationNote: PENDING },
  { id: "gregg-allman", name: "Gregg Allman", era: "", relationship: "Toured with", verification: "unverified", verificationNote: PENDING },
  { id: "eric-clapton", name: "Eric Clapton", era: "", relationship: "Shared the bill with", verification: "unverified", verificationNote: PENDING },
  { id: "pete-townshend", name: "Pete Townshend", era: "", relationship: "Collaborated with", verification: "unverified", verificationNote: PENDING },
];

export const artistsContent = {
  eyebrow: "On stage and in the studio",
  title: "Artists",
  body: "Stories and photographs of Andre and Renee Beeka with the musicians they have worked beside.",
  pendingLabel: "to be confirmed",
  readLabel: "Read the article",
  externalLabel: "Read the full article",
  note: "Connections marked “to be confirmed” are still being checked with the artists. Nothing here implies endorsement.",
  seoDescription:
    "Articles and photographs of Andre and Renee Beeka with the musicians they have worked beside.",
};
