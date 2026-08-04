import type { NavItem, SiteSettings, SocialLink, StreamingLink } from "./types";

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

/** Header navigation. Matches the five items in the approved design. */
export const primaryNav: NavItem[] = [
  { label: "Music", href: "/albums" },
  { label: "Story", href: "/about" },
  { label: "Across the Years", href: "/across-the-years" },
  { label: "Gallery", href: "/gallery" },
  { label: "Support", href: "/contact" },
];

/**
 * Footer "Explore" list. Mirrors the header, plus Press — which is a route of
 * its own in this build and would otherwise have no entry point.
 */
export const footerNav: NavItem[] = [
  { label: "Music", href: "/albums" },
  { label: "Story", href: "/about" },
  { label: "Across the Years", href: "/across-the-years" },
  { label: "Gallery", href: "/gallery" },
  { label: "Press & stories", href: "/press" },
  { label: "Support & contact", href: "/contact" },
];

/** Footer "Details" list. Destinations are placeholders. */
export const footerDetailNav: NavItem[] = [
  { label: "Privacy", href: "#" },
  { label: "Terms", href: "#" },
  { label: "Shipping & returns", href: "#" },
];

export const socialLinks: SocialLink[] = [
  { label: "Instagram", href: "#", placeholder: true },
  { label: "Spotify", href: "#", placeholder: true },
  { label: "Bandcamp", href: "#", placeholder: true },
];

export const streamingLinks: StreamingLink[] = [
  { label: "Spotify", href: "#", placeholder: true },
  { label: "Apple Music", href: "#", placeholder: true },
  { label: "Bandcamp", href: "#", placeholder: true },
];
