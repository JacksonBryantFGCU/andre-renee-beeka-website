/**
 * The single registry of what this site publishes.
 *
 * `src/app/sitemap.ts`, `src/app/robots.ts`, every page's `generateMetadata`,
 * and the launch diagnostics all read from here, so "is this route public?"
 * has exactly one answer and adding a route cannot silently miss the sitemap
 * or silently leak into it.
 */
import { normalizePath } from "./site-url";

export interface PublicRoute {
  /** Canonical path, normalized (leading slash, no trailing slash). */
  path: string;
  /**
   * Plain route title. The site name is appended by the root layout's title
   * template — never bake it in here, or titles read "Gallery | Beeka — Beeka".
   */
  title: string;
  /**
   * When true, this route's `<title>` is the site's own default rather than
   * `"{title} — {site name}"`. Only the home page sets this: "Home — Andre &
   * Renee Beeka" would be a worse tab label than the site's real title, and
   * `title` is still needed here for breadcrumbs and the sitemap.
   */
  usesSiteDefaultTitle?: boolean;
  /** Sitemap priority. Relative weighting only; search engines treat it as a hint. */
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
}

/**
 * Fixed public routes, in navigation order. `/albums/[slug]` is not here —
 * album detail pages are generated from published slugs at sitemap time.
 */
export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  { path: "/", title: "Home", usesSiteDefaultTitle: true, priority: 1.0, changeFrequency: "weekly" },
  { path: "/albums", title: "Music", priority: 0.9, changeFrequency: "weekly" },
  { path: "/about", title: "Our Story", priority: 0.8, changeFrequency: "monthly" },
  { path: "/across-the-years", title: "Across the Years", priority: 0.6, changeFrequency: "monthly" },
  { path: "/gallery", title: "Gallery", priority: 0.6, changeFrequency: "monthly" },
  { path: "/press", title: "Press & Stories", priority: 0.6, changeFrequency: "weekly" },
  { path: "/contact", title: "Contact", priority: 0.7, changeFrequency: "monthly" },
] as const;

/**
 * Path prefixes that must never appear in the sitemap and must never be
 * indexed.
 *
 * - `/studio`  — the authoring environment. Not public content, and its
 *                metadata comes from `next-sanity`, not from this codebase.
 * - `/design-system` — an internal reference page. Already carries a
 *                page-level `robots: noindex`; this keeps it out of the
 *                sitemap and adds a crawl-time `Disallow` as well.
 * - `/purchase` — Checkout return pages, which are per-customer and carry a
 *                Session ID in the query string.
 * - `/api`     — Route Handlers. Nothing there renders.
 */
export const NON_PUBLIC_PATH_PREFIXES = [
  "/studio",
  "/design-system",
  "/purchase",
  "/api",
] as const;

/** Whether a path is eligible for the sitemap and for search indexing. */
export function isIndexablePath(path: string): boolean {
  const normalized = normalizePath(path);
  return !NON_PUBLIC_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

/** Looks up a fixed public route's registry entry. */
export function findPublicRoute(path: string): PublicRoute | undefined {
  const normalized = normalizePath(path);
  return PUBLIC_ROUTES.find((route) => route.path === normalized);
}

/**
 * A slug is usable as a sitemap URL only if it is a plain path segment.
 * Anything with a slash, whitespace, a scheme, or URL-significant characters
 * would either produce a URL that cannot resolve or escape the `/albums/`
 * namespace, so it is dropped rather than encoded into something plausible.
 */
export function isValidAlbumSlug(slug: unknown): slug is string {
  return typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug);
}

/**
 * Deduplicated, ordered, valid album paths.
 *
 * Duplicates are real: `getAlbumSlugs` can return the same slug from Sanity
 * and from the placeholder fallback during a partial migration, and
 * `generateStaticParams` already dedupes for the same reason.
 */
export function albumSitemapPaths(slugs: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const paths: string[] = [];

  for (const slug of slugs) {
    if (!isValidAlbumSlug(slug)) continue;
    const path = `/albums/${slug}`;
    if (seen.has(path)) continue;
    seen.add(path);
    paths.push(path);
  }

  return paths;
}
