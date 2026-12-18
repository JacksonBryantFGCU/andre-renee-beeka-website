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
import { albumCoverNote, catalogIntro } from "../../data/albums";
import { partnershipBiography } from "../../data/artists";
import { aboutBiographyHeading, aboutBiographyNote, aboutHero, aboutMeta, aboutPressSection } from "../../data/about";
import {
  collaborationDisclaimer,
  collaborationEditorialNote,
  collaborationPendingLabel,
  yearsArchiveSection,
  yearsIntro,
  yearsMeta,
  yearsRoadCaseSection,
} from "../../data/collaborations";
import { contactFormContent, contactIntro, contactMeta, musicWithPurpose, supportTiles } from "../../data/contact";
import { galleryIntro, galleryMeta, roadCaseImages } from "../../data/gallery";
import {
  contactSheetContent,
  featuredContent,
  heroContent,
  listenContent,
  partnershipContent,
  pressPreviewContent,
  stayConnectedContent,
  yearsPreviewContent,
} from "../../data/home";
import { pressIntro, pressUnavailableLabel } from "../../data/press";
import { footerDetailNav, footerNav, notFoundContent, primaryNav } from "../../data/site";
import type { MediaAsset, NavItem, PlaceholderNavItem } from "../../data/types";

const media = (m: MediaAsset): MediaAsset => m;
const tile = (id: string) => supportTiles.find((t) => t.id === id)!;

/** Home page sections, in their default order. */
export const HOME_SECTIONS = [
  "hero",
  "featuredRelease",
  "listen",
  "partnership",
  "acrossTheYears",
  "contactSheet",
  "press",
  "stayConnected",
] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const homePageDefaults = {
  sections: [...HOME_SECTIONS] as HomeSection[],
  hero: {
    eyebrow: heroContent.eyebrow,
    headline: heroContent.headline,
    lede: heroContent.lede,
    primaryCta: { ...heroContent.primaryCta },
    secondaryCta: { ...heroContent.secondaryCta },
    stats: heroContent.stats.map((s) => ({ ...s })),
    media: media(heroContent.media),
  },
  featuredRelease: {
    eyebrow: featuredContent.eyebrow,
    description: featuredContent.description,
    artworkCaption: featuredContent.artworkCaption,
    buyLabel: "Buy Album",
    viewLabel: "View Album",
  },
  listen: { ...listenContent },
  partnership: {
    eyebrow: partnershipContent.eyebrow,
    title: partnershipContent.title,
    body: partnershipContent.body,
    cta: { ...partnershipContent.cta },
    media: partnershipContent.media.map(media),
  },
  acrossTheYears: {
    eyebrow: yearsPreviewContent.eyebrow,
    title: yearsPreviewContent.title,
    cta: { ...yearsPreviewContent.cta },
    pendingLabel: "Relationship to be confirmed",
    disclaimer: collaborationDisclaimer,
  },
  contactSheet: {
    eyebrow: contactSheetContent.eyebrow,
    title: contactSheetContent.title,
    cta: { ...contactSheetContent.cta },
    caption: contactSheetContent.caption,
    media: contactSheetContent.media.map(media),
  },
  press: { title: pressPreviewContent.title, cta: { ...pressPreviewContent.cta } },
  stayConnected: {
    eyebrow: stayConnectedContent.eyebrow,
    title: stayConnectedContent.title,
    body: stayConnectedContent.body,
    primaryCta: { ...stayConnectedContent.primaryCta },
    secondaryCta: { ...stayConnectedContent.secondaryCta },
  },
};

export const aboutPageDefaults = {
  hero: {
    eyebrow: aboutHero.eyebrow,
    headline: aboutHero.headline,
    lede: aboutHero.lede,
    media: media(aboutHero.media),
  },
  biography: {
    heading: aboutBiographyHeading,
    note: aboutBiographyNote,
    paragraphs: [...partnershipBiography],
    roleNote: "Role and credit to be confirmed",
  },
  press: {
    title: aboutPressSection.title,
    note: aboutPressSection.note,
    cta: { ...aboutPressSection.cta },
    unavailableLabel: pressUnavailableLabel,
  },
  seo: { description: aboutMeta.description },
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
    coverNote: albumCoverNote,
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

export const yearsPageDefaults = {
  hero: {
    eyebrow: yearsIntro.eyebrow,
    title: yearsIntro.title,
    body: yearsIntro.body,
    media: media(yearsIntro.media),
  },
  archive: {
    title: yearsArchiveSection.title,
    status: yearsArchiveSection.status,
    pendingLabel: collaborationPendingLabel,
    editorialNote: collaborationEditorialNote,
  },
  roadCase: {
    title: yearsRoadCaseSection.title,
    subtitle: yearsRoadCaseSection.subtitle,
    images: roadCaseImages.map((image) => media(image.media)),
  },
  seo: { description: yearsMeta.description },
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

export const contactPageDefaults = {
  hero: { ...contactIntro },
  support: {
    buyTitle: tile("buy").title,
    buyBody: tile("buy").body,
    buyButton: { ...tile("buy").action! },
    listenTitle: tile("listen").title,
    listenBody: tile("listen").body,
    showsTitle: tile("shows").title,
    showsBody: tile("shows").body,
    showsStatus: tile("shows").status!,
  },
  musicWithPurpose: { ...musicWithPurpose },
  form: {
    heading: contactFormContent.heading,
    body: contactFormContent.body,
    privacyNote: contactFormContent.privacyNote,
    labels: { ...contactFormContent.labels },
    status: {
      submitting: contactFormContent.status.submitting,
      successHeading: contactFormContent.status.successHeading,
      successBody: contactFormContent.status.successBody,
      errorHeading: contactFormContent.status.errorHeading,
      errors: { ...contactFormContent.status.errors },
    },
  },
  seo: { description: contactMeta.description },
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
  aboutPage: aboutPageDefaults,
  musicPage: musicPageDefaults,
  yearsPage: yearsPageDefaults,
  galleryPage: galleryPageDefaults,
  pressPage: pressPageDefaults,
  contactPage: contactPageDefaults,
  siteNavigation: siteNavigationDefaults,
};

export type PageType = keyof typeof PAGE_DEFAULTS;
export type PageContent<T extends PageType> = (typeof PAGE_DEFAULTS)[T];
