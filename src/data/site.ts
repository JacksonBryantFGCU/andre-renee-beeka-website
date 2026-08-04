import type {
  NavItem,
  PlaceholderNavItem,
  SiteSettings,
  SocialLink,
  StreamingLink,
} from "./types";

export const siteSettings: SiteSettings = {
  name: "Andre & Renee Beeka",
  tagline: "Blues · Rock · Soul",
  description:
    "A songwriting and performing partnership in blues, rock, and soul. Records cut live and sold directly by the artists.",
  legalNotice:
    "Selected releases contribute a stated share of proceeds to named organizations; details appear on each album page. Album purchases are retail transactions, not tax-deductible donations. Collaboration history is subject to artist confirmation.",
  copyright:
    "© 2026 Andre & Renee Beeka — design concept with placeholder content and photography.",
};

/**
 * Header navigation.
 *
 * The five items and their order come from the approved design. The prototype's
 * internal state names are mapped to clearer public routes — its `story` page is
 * published as "Our Story" at /about, and its `support` page as "Contact" at
 * /contact. Home is reached through the wordmark, as in the design.
 */
export const primaryNav: NavItem[] = [
  { label: "Music", href: "/albums" },
  { label: "Our Story", href: "/about" },
  { label: "Across the Years", href: "/across-the-years" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
];

/**
 * Footer "Explore" list. Mirrors the header, plus Press — which is a route of
 * its own in this build and would otherwise have no entry point.
 */
export const footerNav: NavItem[] = [
  { label: "Our Story", href: "/about" },
  { label: "Music", href: "/albums" },
  { label: "Across the Years", href: "/across-the-years" },
  { label: "Gallery", href: "/gallery" },
  { label: "Press & stories", href: "/press" },
  { label: "Contact", href: "/contact" },
];

/**
 * Footer "Details" list. These pages do not exist yet, so `href` is null and the
 * footer renders them as inert labels rather than dead `#` links.
 */
export const footerDetailNav: PlaceholderNavItem[] = [
  { label: "Privacy", href: null },
  { label: "Terms", href: null },
  { label: "Shipping & returns", href: null },
];

/** Global 404, from the approved v3 error page. */
export const notFoundContent = {
  eyebrow: "Error 404",
  title: "This one's not in the catalog.",
  body: "The link may be old, or the page may have moved. The records, the archive, and the photographs are all still here.",
  primaryCta: { label: "Back to home", href: "/" },
  secondaryCta: { label: "Explore the music", href: "/albums" },
};

/** Destinations are unknown, so these render inert until real URLs arrive. */
export const socialLinks: SocialLink[] = [
  { label: "Instagram", href: null },
  { label: "Spotify", href: null },
  { label: "Bandcamp", href: null },
];

export const streamingLinks: StreamingLink[] = [
  { label: "Spotify", href: null },
  { label: "Apple Music", href: null },
  { label: "Bandcamp", href: null },
];
