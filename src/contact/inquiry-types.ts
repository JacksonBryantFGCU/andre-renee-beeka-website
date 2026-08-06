/**
 * The inquiry types the contact form offers.
 *
 * This list is application-controlled, not visitor-controlled: the browser
 * submits an `id` from it, the server re-validates against the same list,
 * and the server builds the email subject from the `label` here. A value
 * outside this list is rejected — the visitor can never influence the
 * subject line directly.
 *
 * Safe to import from a Client Component: it is public copy with no
 * configuration in it. The labels come from the approved contact-page
 * design and must stay in the same order.
 */
export const CONTACT_INQUIRY_TYPES = [
  { id: "general", label: "General enquiry" },
  { id: "press", label: "Press" },
  { id: "booking", label: "Performance booking" },
  { id: "licensing", label: "Licensing" },
  { id: "collaboration", label: "Collaboration" },
  { id: "order-support", label: "Album order support" },
] as const;

export type ContactInquiryTypeId = (typeof CONTACT_INQUIRY_TYPES)[number]["id"];

export const CONTACT_INQUIRY_TYPE_IDS = CONTACT_INQUIRY_TYPES.map((type) => type.id) as [
  ContactInquiryTypeId,
  ...ContactInquiryTypeId[],
];

export const DEFAULT_CONTACT_INQUIRY_TYPE: ContactInquiryTypeId = "general";

export function isContactInquiryTypeId(value: unknown): value is ContactInquiryTypeId {
  return typeof value === "string" && CONTACT_INQUIRY_TYPE_IDS.includes(value as ContactInquiryTypeId);
}

/** The human-readable label for a validated inquiry type id. */
export function getInquiryTypeLabel(id: ContactInquiryTypeId): string {
  return CONTACT_INQUIRY_TYPES.find((type) => type.id === id)?.label ?? "General enquiry";
}
