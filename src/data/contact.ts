import { streamingLinks } from "./site";
import type { PlaceholderNavItem } from "./types";

/**
 * /contact copy, from the approved v3 "Support & contact" page.
 *
 * No email address, streaming URL, or show date is published here: none has
 * been supplied. Every destination is either a real internal route or an
 * explicitly unavailable label. Nothing renders as `href="#"`.
 */

export const contactIntro = {
  title: "Support & contact",
  body: "Buying a record helps most. Everything else here helps too — and if you need to reach Andre and Renee about general enquiries, performances, press, licensing, collaboration, or an album order, the form is at the bottom of this page.",
};

/** A cell in the three-up hairline grid. */
export interface SupportTile {
  id: string;
  title: string;
  body: string;
  /** Internal route rendered as a button, when one exists. */
  action?: { label: string; href: string };
  /** Outbound destinations, rendered inert while `href` is null. */
  links?: PlaceholderNavItem[];
  /** Plain bordered statement used when there is nothing to link to. */
  status?: string;
}

export const supportTiles: SupportTile[] = [
  {
    id: "buy",
    title: "Buy a record",
    body: "Direct purchases return the most to the artists and fund the next session.",
    action: { label: "Shop albums", href: "/albums" },
  },
  {
    id: "listen",
    title: "Listen & share",
    body: "Streaming pays little, but it travels. A playlist add genuinely brings new listeners.",
    // Reuses the site-wide streaming list, whose URLs are all still unknown.
    links: streamingLinks.slice(0, 2),
  },
  {
    id: "shows",
    title: "Come to a show",
    body: "Dates are listed here once they are confirmed.",
    status: "No dates announced — next run being booked",
  },
];

export const musicWithPurpose = {
  eyebrow: "Music with purpose",
  title: "Two releases contribute a stated share of their proceeds.",
  body: "That is a commitment made by the artists, not a donation made by you — buying an album is not tax-deductible. To give directly, the organizations accept donations on their own websites.",
  /** Kept visible under the cards. These are legal statements, not copy. */
  note: "Organization names, amounts, and dates are placeholders pending approval",
};

export const contactFormContent = {
  heading: "Get in touch",
  body: "One form for everything: press, performances, licensing, collaboration, and help with an order. Press and licensing are answered first.",
  labels: {
    topic: "Topic",
    name: "Your name",
    email: "Email",
    message: "Message",
    consent: "My details may be used to reply to this message.",
    submit: "Send message",
    submitting: "Sending…",
  },
  /**
   * Shown under the intro copy beside the form. Deliberately makes no promise
   * about how quickly a reply arrives — no response time has been agreed with
   * Andre and Renee.
   */
  privacyNote:
    "Your name, email address, and message are sent to Andre and Renee so they can reply to you. They are not added to a mailing list.",
  /**
   * Submission outcomes. Each states plainly what did or did not happen — the
   * success line is only ever shown after the server confirms the message was
   * accepted for delivery, and no failure line is allowed to read like a
   * success. Keyed by `ContactErrorCode` in src/contact/form-state.ts.
   */
  status: {
    submitting: "Sending your message…",
    successHeading: "Message sent",
    successBody: "Your message was sent successfully.",
    errorHeading: "Your message was not sent",
    errors: {
      validation: "Some details need correcting. Check the fields above and try again.",
      rateLimited:
        "Several messages have already been sent from this connection. Please wait a little while and try again.",
      deliveryUnavailable:
        "Messages cannot be sent from this form right now. Nothing was sent — please try again later.",
      deliveryFailed:
        "The message could not be delivered. Nothing reached Andre and Renee — please try again.",
      network:
        "Your message could not be sent because the connection failed. Check your connection and try again.",
      unexpected: "Something went wrong and the message was not sent. Please try again.",
    },
  },
};

export const contactMeta = {
  title: "Contact | Andre & Renee Beeka",
  description:
    "Reach Andre and Renee Beeka about performances, press, licensing, collaboration, or an album order, and see the ways to support the music.",
};
