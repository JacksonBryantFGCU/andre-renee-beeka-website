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
    // The wordmark fields are the header/footer logotype's two lines; the
    // artist name/site title are the "full name" used in copy and <title>.
    // The wordmark is the more specific field, so it wins when present.
    name: sanity.wordmarkPrimary || sanity.artistName || sanity.siteTitle || fallback.name,
    tagline: sanity.wordmarkSecondary || fallback.tagline,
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

// Deliberately simple — good enough to reject obvious junk without pulling in
// a validation dependency for one field.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Only returns a contact email when it is present and passes a basic shape
 * check. `siteSettings` is a Studio-only singleton with no per-field
 * verification workflow, so there is no "verified" flag to check here — an
 * editor-entered value is trusted once it looks like a real address. An
 * invalid or missing value falls back to `null`, which callers must render as
 * "no email published" rather than a broken `mailto:` link.
 */
export function normalizeContactEmail(sanity: SITE_SETTINGS_QUERY_RESULT | null): string | null {
  const email = sanity?.contactEmail?.trim();
  if (!email || !EMAIL_PATTERN.test(email)) return null;
  return email;
}
