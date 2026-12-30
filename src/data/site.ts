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
    "Selected releases contribute a stated share of proceeds to named organizations; details appear on each album page. Album purchases are retail transactions, not tax-deductible donations.",
  copyright:
    "© 2026 Andre & Renee Beeka — design concept with placeholder content and photography.",
};

/** Header navigation. Home is reached through the wordmark. */
export const primaryNav: NavItem[] = [
  { label: "Albums", href: "/albums" },
  { label: "Artists", href: "/artists" },
  { label: "Gallery", href: "/gallery" },
  { label: "Press & Stories", href: "/press" },
];

/** Footer "Explore" list. */
export const footerNav: NavItem[] = primaryNav;

/**
 * Pages this site used to have. Their addresses redirect to the home page, or
 * to /artists for /across-the-years, which it replaced
 * (next.config.ts), and links to them saved in Sanity are ignored
 * (src/content/pages/merge.ts).
 */
export const RETIRED_PATHS: readonly string[] = ["/about", "/across-the-years", "/contact"];

/**
 * Footer "Details" list. These pages do not exist yet, so `href` is null and the
 * footer leaves them out until they have a link.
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
  body: "The link may be old, or the page may have moved. The records and the photographs are all still here.",
  primaryCta: { label: "Back to home", href: "/" },
  secondaryCta: { label: "Explore the music", href: "/albums" },
};

/** Destinations are unknown, so the footer leaves these out until real URLs arrive. */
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
