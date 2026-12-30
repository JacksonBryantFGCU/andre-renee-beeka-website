/**
 * Built-in ("hardcoded") page content — the backup copy.
 *
 * Every editable page in Studio ("Pages" folder) has a matching entry here.
 * The site always starts from these values and lays any Sanity content over
 * the top, field by field (see `./merge.ts`). So if Sanity is slow, down,
 * unconfigured, or a field is left empty, the page still renders with the
 * wording below.
 *
 * The Studio forms for these pages are generated from these objects too
 * (src/sanity/schemaTypes/pages), and `scripts/seed-pages.ts` copies them into
 * Sanity, so the three never drift apart. To add an editable piece of text:
 * add it here, use it in the component, then re-run the seed script.
 *
 * Everything is assembled from the original `src/data/*` modules so that the
 * approved wording stays in one place.
 */
import { catalogIntro } from "../../data/albums";
import { artistsContent } from "../../data/collaborations";
import { galleryIntro, galleryMeta } from "../../data/gallery";
import { contactSheetContent, featuredContent, heroContent, pressPreviewContent } from "../../data/home";
import { pressIntro, pressUnavailableLabel } from "../../data/press";
import { footerDetailNav, footerNav, notFoundContent, primaryNav } from "../../data/site";
import type { MediaAsset, NavItem, PlaceholderNavItem } from "../../data/types";

const media = (m: MediaAsset): MediaAsset => m;

/** Home page sections, in their default order. */
export const HOME_SECTIONS = ["hero", "featuredRelease", "contactSheet", "press"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const homePageDefaults = {
  sections: [...HOME_SECTIONS] as HomeSection[],
  hero: {
    eyebrow: heroContent.eyebrow,
    headline: heroContent.headline,
    lede: heroContent.lede,
    primaryCta: { ...heroContent.primaryCta },
    secondaryCta: { ...heroContent.secondaryCta },
    media: media(heroContent.media),
  },
  featuredRelease: {
    eyebrow: featuredContent.eyebrow,
    description: featuredContent.description,
    buyLabel: "Buy Album",
    viewLabel: "View Album",
    flipLabel: "See who contributed",
    contributorsHeading: "Contributors",
    contributorsPending: "Names coming soon",
    flipBackLabel: "Back to the cover",
  },
  contactSheet: {
    eyebrow: contactSheetContent.eyebrow,
    title: contactSheetContent.title,
    cta: { ...contactSheetContent.cta },
    media: contactSheetContent.media.map(media),
  },
  press: { title: pressPreviewContent.title, cta: { ...pressPreviewContent.cta } },
};

export const musicPageDefaults = {
  catalog: {
    eyebrow: catalogIntro.eyebrow,
    title: catalogIntro.title,
    body: catalogIntro.body,
    shippingNote: "Shipping and delivery terms are placeholder copy pending confirmation",
    viewLabel: "View Album",
  },
  albumPage: {
    listenElsewhere: "Listen elsewhere",
    tracksHeading: "Tracks",
    tracksPending: "Track listing to be supplied by the artists",
    linerNotesHeading: "Liner notes",
    linerNotesPending: "Liner notes to be supplied by the artists",
    writtenBy: "Written by",
    producedBy: "Produced by",
    engineeredBy: "Engineered by",
    band: "Band",
    creditsPending: "Credits pending confirmation by the artists",
    relatedHeading: "Related releases",
  },
};

export const artistsPageDefaults = {
  hero: {
    eyebrow: artistsContent.eyebrow,
    title: artistsContent.title,
    body: artistsContent.body,
  },
  list: {
    pendingLabel: artistsContent.pendingLabel,
    readLabel: artistsContent.readLabel,
    externalLabel: artistsContent.externalLabel,
    note: artistsContent.note,
  },
  seo: { description: artistsContent.seoDescription },
};

export const galleryPageDefaults = {
  hero: {
    eyebrow: galleryIntro.eyebrow,
    title: galleryIntro.title,
    body: galleryIntro.body,
    navLabel: galleryIntro.navLabel,
    lightboxHint: galleryIntro.lightboxHint,
  },
  seo: { description: galleryMeta.description },
};

export const pressPageDefaults = {
  hero: { eyebrow: pressIntro.eyebrow, title: pressIntro.title, body: pressIntro.body, note: pressIntro.note },
  cards: { unavailableLabel: pressUnavailableLabel },
};

export const siteNavigationDefaults = {
  header: {
    links: primaryNav.map((item): NavItem => ({ ...item })),
    shopLabel: "Shop Albums",
  },
  footer: {
    exploreHeading: "Explore",
    exploreLinks: footerNav.map((item): NavItem => ({ ...item })),
    detailsHeading: "Details",
    detailLinks: footerDetailNav.map((item): PlaceholderNavItem => ({ ...item })),
  },
  notFound: {
    eyebrow: notFoundContent.eyebrow,
    title: notFoundContent.title,
    body: notFoundContent.body,
    primaryCta: { ...notFoundContent.primaryCta },
    secondaryCta: { ...notFoundContent.secondaryCta },
  },
};

/** Every editable page, keyed by its Sanity document type (and fixed document ID). */
export const PAGE_DEFAULTS = {
  homePage: homePageDefaults,
  musicPage: musicPageDefaults,
  artistsPage: artistsPageDefaults,
  galleryPage: galleryPageDefaults,
  pressPage: pressPageDefaults,
  siteNavigation: siteNavigationDefaults,
};

export type PageType = keyof typeof PAGE_DEFAULTS;
export type PageContent<T extends PageType> = (typeof PAGE_DEFAULTS)[T];
