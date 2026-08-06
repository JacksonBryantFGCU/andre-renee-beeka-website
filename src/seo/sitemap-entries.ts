/**
 * Sitemap composition, kept pure so every inclusion and exclusion rule is
 * testable without a Sanity client or a running server. `src/app/sitemap.ts`
 * supplies the origin and the album slugs and does nothing else.
 */
import type { MetadataRoute } from "next";
import { albumSitemapPaths, isIndexablePath, PUBLIC_ROUTES, type PublicRoute } from "./routes";
import { absoluteUrl } from "./site-url";

/** Sitemap weighting for album detail pages — below the catalogue, above the archive pages. */
const ALBUM_PRIORITY = 0.8;

export function buildSitemapEntries(
  origin: string | null,
  albumSlugs: readonly unknown[],
): MetadataRoute.Sitemap {
  // No publishable origin means no correct URL exists to publish. An empty
  // sitemap is the honest answer; `launch:preflight -- production` reports it.
  if (!origin) return [];

  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  const add = (
    path: string,
    priority: number,
    changeFrequency: PublicRoute["changeFrequency"],
  ) => {
    // Applied to registry routes too, so a non-public route added to
    // PUBLIC_ROUTES by mistake still cannot reach the sitemap.
    if (!isIndexablePath(path)) return;
    const url = absoluteUrl(path, origin);
    if (!url || seen.has(url)) return;
    seen.add(url);
    entries.push({ url, changeFrequency, priority });
  };

  for (const route of PUBLIC_ROUTES) {
    add(route.path, route.priority, route.changeFrequency);
  }

  for (const path of albumSitemapPaths(albumSlugs)) {
    add(path, ALBUM_PRIORITY, "monthly");
  }

  return entries;
}
