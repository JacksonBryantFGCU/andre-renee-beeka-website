import "server-only";
import type { StegaConfig } from "next-sanity";
import { client } from "./client";

/**
 * The client used **only while Draft Mode is on** — that is, while the site is
 * open inside Studio's Presentation tool ("click-to-edit").
 *
 * - `perspective: "drafts"` shows unpublished edits as they are typed.
 * - `stega` hides invisible markers inside text so the preview overlay knows
 *   which field each piece of text came from. Clicking the text opens that
 *   field in the editor.
 *
 * Stega is opt-in per field (`EDITABLE_TEXT_FIELDS`), not on for everything.
 * Many string values in this schema are compared in code — `entryType`,
 * `relationshipType`, `kind`, `availability`, `contributionType`, slugs,
 * verification status — and an invisible marker in any of them would
 * silently break that logic. Only free-text fields that are displayed as-is
 * are marked.
 *
 * The published site never uses this client: `getSanityClient()` returns it
 * only when `draftMode()` is enabled, and Draft Mode can only be switched on
 * through `/api/draft-mode/enable`, which validates a secret that Studio
 * generates.
 */
const EDITABLE_TEXT_FIELDS = new Set([
  // Albums & tracks
  "title",
  "shortDescription",
  "fullDescription",
  "recordingNotes",
  "linerNotes",
  "previewLabel",
  "organizationName",
  // Artists
  "name",
  "role",
  "shortBiography",
  "fullBiography",
  "featuredQuote",
  // Across the Years
  "eraLabel",
  "relationshipDescription",
  // Press & stories
  "excerpt",
  "publicationName",
  "authorName",
  "body",
  // Gallery
  "caption",
  "photographer",
  "credit",
  // Site settings
  "wordmarkPrimary",
  "wordmarkSecondary",
  "siteDescription",
  "generalContactLabel",
  "footerStatement",
  "copyrightText",
  "shippingSummary",
  "purchaseLaunchMessage",
]);

/**
 * Page documents ("Pages" folder in Studio) hold nothing but display text, so
 * every string in them is marked — except links, search-engine text (which
 * ends up in <head>) and anything Sanity's own default filter rejects (URLs,
 * dates, IDs).
 */
const PAGE_DOCUMENT_TYPES = new Set([
  "homePage",
  "aboutPage",
  "musicPage",
  "yearsPage",
  "galleryPage",
  "pressPage",
  "contactPage",
  "siteNavigation",
]);
const PAGE_UNMARKED_KEYS = new Set(["href", "section", "seo"]);

const stega: StegaConfig = {
  enabled: true,
  studioUrl: "/studio/site",
  filter: (props) => {
    const docType = (props.sourceDocument as { _type?: string } | undefined)?._type;
    if (docType && PAGE_DOCUMENT_TYPES.has(docType)) {
      const keys = props.sourcePath.filter((segment): segment is string => typeof segment === "string");
      if (keys.some((key) => PAGE_UNMARKED_KEYS.has(key))) return false;
      return props.filterDefault(props);
    }
    const keys = props.sourcePath.filter((segment): segment is string => typeof segment === "string");
    const last = keys.at(-1);
    if (!last) return false;
    // Portable Text spans end in `.text`; mark them when they sit inside an
    // editable rich-text field such as `body` or `fullBiography`.
    if (last === "text") return keys.some((key) => EDITABLE_TEXT_FIELDS.has(key));
    return EDITABLE_TEXT_FIELDS.has(last);
  },
};

export const previewClient = client.withConfig({
  token: process.env.SANITY_API_READ_TOKEN,
  perspective: "drafts",
  useCdn: false,
  stega,
});
