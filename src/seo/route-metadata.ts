/**
 * The content-aware entry points pages call from `generateMetadata`.
 *
 * Kept separate from `metadata.ts` so that module stays pure — importing the
 * content layer pulls in the Sanity client, which requires project
 * environment variables at import time. Splitting them means the metadata
 * rules can be unit-tested with no environment at all, and pages still get a
 * one-line call.
 */
import type { Metadata } from "next";
import { getSiteSettings } from "@/content";
import { buildRouteMetadata, createSeoContext, type RouteMetadataInput, type SeoContext } from "./metadata";
import { getMetadataOrigin } from "./site-url";

/**
 * Builds the SEO context from live site settings.
 *
 * `getSiteSettings` falls back to placeholder settings whenever Sanity is
 * unconfigured, empty, or unreachable, so this never throws and never yields
 * blank metadata. Repeated calls within one render are deduplicated by the
 * Next.js fetch cache, so a page calling this in `generateMetadata` and the
 * root layout calling it again cost one request between them.
 */
export async function getSeoContext(): Promise<SeoContext> {
  const { settings } = await getSiteSettings();
  return createSeoContext(settings, getMetadataOrigin());
}

/** One-line `generateMetadata` body for routes that need nothing but the site context. */
export async function routeMetadata(input: RouteMetadataInput): Promise<Metadata> {
  return buildRouteMetadata(await getSeoContext(), input);
}
