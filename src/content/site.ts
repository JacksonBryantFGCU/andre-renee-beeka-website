import { siteSettings as placeholderSiteSettings, socialLinks as placeholderSocialLinks, streamingLinks as placeholderStreamingLinks } from "@/data";
import type { SiteSettings, SocialLink, StreamingLink } from "@/data/types";
import { SITE_SETTINGS_QUERY } from "@/sanity/lib/queries";
import type { SITE_SETTINGS_QUERY_RESULT } from "@/sanity/types";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "./fetch";
import {
  normalizeContactEmail,
  normalizeSiteSettings,
  normalizeSocialLinks,
  normalizeStreamingLinks,
} from "./normalize/site";

export interface SiteContent {
  settings: SiteSettings;
  socialLinks: SocialLink[];
  streamingLinks: StreamingLink[];
  /**
   * A general contact address, only ever populated when the singleton
   * document supplies a syntactically valid email. There is no separate
   * verification workflow for `siteSettings` (it's a Studio-only singleton,
   * not open content), so "present and well-formed" is treated as the safety
   * bar — see `normalizeContactEmail`.
   */
  contactEmail: string | null;
  contactLabel: string | null;
  shippingSummary: string | null;
  purchaseLaunchMessage: string | null;
}

export async function getSiteSettings(): Promise<SiteContent> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<SITE_SETTINGS_QUERY_RESULT>(
      SITE_SETTINGS_QUERY,
      {},
      { next: { revalidate: REVALIDATE_SECONDS } },
    );
  });

  return {
    settings: normalizeSiteSettings(sanity, placeholderSiteSettings),
    socialLinks: normalizeSocialLinks(sanity, placeholderSocialLinks),
    streamingLinks: normalizeStreamingLinks(sanity, placeholderStreamingLinks),
    contactEmail: normalizeContactEmail(sanity),
    contactLabel: sanity?.generalContactLabel || null,
    shippingSummary: sanity?.shippingSummary || null,
    purchaseLaunchMessage: sanity?.purchaseLaunchMessage || null,
  };
}
