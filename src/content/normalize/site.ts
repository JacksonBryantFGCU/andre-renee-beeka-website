import type { SiteSettings, SocialLink, StreamingLink } from "@/data/types";
import type { SITE_SETTINGS_QUERY_RESULT } from "@/sanity/types";

/**
 * Merges Sanity site settings onto the placeholder settings field by field.
 * Fields the Sanity schema doesn't model (or that are still empty in Studio)
 * keep the placeholder value, so a partially-filled-in singleton document
 * never blanks out copy the UI depends on.
 */
export function normalizeSiteSettings(
  sanity: SITE_SETTINGS_QUERY_RESULT | null,
  fallback: SiteSettings,
): SiteSettings {
  if (!sanity) return fallback;

  return {
    name: sanity.artistName || sanity.siteTitle || fallback.name,
    tagline: fallback.tagline,
    description: sanity.siteDescription || fallback.description,
    legalNotice: sanity.footerStatement || fallback.legalNotice,
    copyright: sanity.copyrightText || fallback.copyright,
  };
}

type SanityLink = { platform?: string | null; label?: string | null; url?: string | null } | null;

function toLink(link: SanityLink): SocialLink | StreamingLink | null {
  if (!link) return null;
  const label = link.label || (link.platform ? link.platform[0].toUpperCase() + link.platform.slice(1) : null);
  if (!label) return null;
  return { label, href: link.url || null };
}

export function normalizeSocialLinks(
  sanity: SITE_SETTINGS_QUERY_RESULT | null,
  fallback: SocialLink[],
): SocialLink[] {
  const links = sanity?.socialLinks?.map(toLink).filter((l): l is SocialLink => l !== null);
  return links && links.length > 0 ? links : fallback;
}

export function normalizeStreamingLinks(
  sanity: SITE_SETTINGS_QUERY_RESULT | null,
  fallback: StreamingLink[],
): StreamingLink[] {
  const links = sanity?.streamingLinks?.map(toLink).filter((l): l is StreamingLink => l !== null);
  return links && links.length > 0 ? links : fallback;
}
