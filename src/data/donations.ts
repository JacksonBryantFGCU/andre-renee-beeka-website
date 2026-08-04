import type { DonationCommitment } from "./types";

const UNAPPROVED =
  "Organization, amount, dates, and wording are placeholders. This is a legal statement and must be approved before publication.";

/**
 * Charitable commitments attached to individual releases.
 *
 * Every field below is invented for the design prototype. None of it may be
 * published as written.
 */
export const donationCommitments: DonationCommitment[] = [
  {
    id: "harborlight",
    organization: "Harborlight Music Fund",
    releaseTitle: "The Long Room",
    contribution: "20% of net proceeds",
    period: "1 March 2025 – 28 February 2026",
    basis:
      "Calculated on net proceeds after payment fees, manufacturing, and shipping.",
    taxStatement: "This is a retail purchase, not a tax-deductible donation.",
    verification: "unverified",
    verificationNote: UNAPPROVED,
  },
  {
    id: "ivy-street",
    organization: "Ivy Street Community Studio",
    releaseTitle: "Two Rivers",
    contribution: "A fixed $2.00 per copy",
    period: "Ongoing while the pressing remains in print",
    basis: "Applied to every copy sold.",
    taxStatement: "This is a retail purchase, not a tax-deductible donation.",
    verification: "unverified",
    verificationNote: UNAPPROVED,
  },
];

export function getDonationCommitment(id: string | undefined) {
  if (!id) return undefined;
  return donationCommitments.find((commitment) => commitment.id === id);
}
