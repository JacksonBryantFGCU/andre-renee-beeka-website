import { siteSettings as placeholderSiteSettings, socialLinks as placeholderSocialLinks, streamingLinks as placeholderStreamingLinks } from "@/data";
import type { SiteSettings, SocialLink, StreamingLink } from "@/data/types";
import { SITE_SETTINGS_QUERY } from "@/sanity/lib/queries";
import type { SITE_SETTINGS_QUERY_RESULT } from "@/sanity/types";
import { fetchFromSanity, getSanityClient } from "./fetch";
import { normalizeSiteSettings, normalizeSocialLinks, normalizeStreamingLinks } from "./normalize/site";

export interface SiteContent {
  settings: SiteSettings;
  socialLinks: SocialLink[];
  streamingLinks: StreamingLink[];
}

export async function getSiteSettings(): Promise<SiteContent> {
  const sanity = await fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<SITE_SETTINGS_QUERY_RESULT>(SITE_SETTINGS_QUERY);
  });

  return {
    settings: normalizeSiteSettings(sanity, placeholderSiteSettings),
    socialLinks: normalizeSocialLinks(sanity, placeholderSocialLinks),
    streamingLinks: normalizeStreamingLinks(sanity, placeholderStreamingLinks),
  };
}
