import type { MetadataRoute } from "next";
import { getAlbumSlugs } from "@/content";
import { buildSitemapEntries } from "@/seo/sitemap-entries";
import { getMetadataOrigin } from "@/seo/site-url";

/**
 * `/sitemap.xml`.
 *
 * Composition lives in `src/seo/sitemap-entries.ts` so the inclusion and
 * exclusion rules are unit-tested; this file only supplies the two inputs.
 *
 * Intentional fallback behaviour:
 *
 * - **No publishable site URL** (unset in production, malformed, http in
 *   production, or localhost in production): an empty sitemap. A sitemap of
 *   `localhost` or invented-domain URLs is worse than none, and throwing here
 *   would fail the production build. `pnpm launch:preflight -- production`
 *   reports this as a blocking issue, which is where it belongs.
 * - **Sanity unconfigured, unreachable, or empty**: `getAlbumSlugs` already
 *   falls back to the placeholder slugs, so the fixed routes and the
 *   placeholder catalogue are listed. Those are the pages the site actually
 *   serves in that state, so listing them is accurate.
 * - **Albums with missing or malformed slugs**: dropped, along with duplicates
 *   that arise when Sanity and the placeholder data supply the same slug.
 *
 * No `lastModified` is emitted anywhere. The content layer normalizes Sanity
 * documents into UI shapes and does not carry `_updatedAt` through to the page
 * level, and the fixed routes have no meaningful modification date at all — a
 * build timestamp would be a fabricated change signal on every deploy.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getMetadataOrigin();
  if (!origin) return [];

  return buildSitemapEntries(origin, await getAlbumSlugs());
}
