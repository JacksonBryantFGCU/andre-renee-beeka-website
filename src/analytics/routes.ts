/**
 * Which paths analytics is allowed to see, and what it is allowed to see of
 * them.
 *
 * ## Excluded routes
 *
 * On an excluded path **no analytics provider is mounted at all** — not
 * Cloudflare, not Vercel, not GA4 — and `trackAnalyticsEvent` refuses to
 * dispatch. This is the safer of the two options the phase brief offered: it
 * does not depend on any provider honouring a sanitized URL we hand it, and it
 * cannot be undone by a provider's own automatic page-view logic reading
 * `location.href` for itself.
 *
 * - `/purchase` — the Checkout return page carries `?session_id=cs_test_…`.
 *   A Stripe Session ID is a bearer-ish identifier for one customer's
 *   purchase; it must never leave this origin. Excluding the whole prefix
 *   means the question "did the provider strip the query string?" never has to
 *   be asked.
 * - `/studio` — Sanity Studio. Authenticated, non-public, and not the site.
 *   It is also the one path with no CSP, so adding third-party script hosts
 *   there would be the least supervised place on the origin.
 * - `/design-system` — an internal reference page. Its traffic would be ours,
 *   not visitors'.
 * - `/api` — Route Handlers render nothing; client analytics could not reach
 *   them anyway. Listed so the intent is explicit rather than incidental.
 *
 * These are the same prefixes `src/seo/routes.ts` keeps out of the sitemap,
 * for overlapping but not identical reasons — a test asserts the analytics
 * list covers every non-public SEO prefix, so adding one there cannot silently
 * leave it tracked here.
 *
 * ## URL policy
 *
 * Analytics sees a **pathname and nothing else**. No query string, no
 * fragment, no `location.href`. That is enforced here rather than at each call
 * site: `analyticsPathname` throws away everything from the first `?` or `#`
 * and refuses to return a value for an excluded path.
 */

export const ANALYTICS_EXCLUDED_PATH_PREFIXES = [
  "/purchase",
  "/studio",
  "/design-system",
  "/api",
] as const;

/**
 * Reduces any input to a bare path.
 *
 * Accepts a pathname, a path with a query string or fragment, or a full URL —
 * a caller that hands over `location.href` by mistake gets the path, not a
 * leak. Anything unparseable becomes `"/"` rather than being passed through.
 */
export function toPathname(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "/";

  // Full URL, protocol-relative URL, or anything with an authority component.
  const withoutScheme = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "//");
  let path = withoutScheme;
  if (path.startsWith("//")) {
    const afterHost = path.indexOf("/", 2);
    path = afterHost === -1 ? "/" : path.slice(afterHost);
  }

  // Everything from the first `?` or `#` is discarded, whichever comes first.
  const cut = path.search(/[?#]/);
  if (cut !== -1) path = path.slice(0, cut);

  if (!path.startsWith("/")) path = `/${path}`;
  // Trailing slash removed so `/albums/` and `/albums` are one page, but `/`
  // itself is preserved.
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);

  return path;
}

/** Whether a path is one analytics must not run on or report. */
export function isAnalyticsExcludedPath(input: string): boolean {
  const path = toPathname(input);
  return ANALYTICS_EXCLUDED_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/**
 * The one value analytics may be given for "where the visitor is": a bare
 * pathname, or `null` when this path is excluded.
 *
 * `null` is not an error state — it is the expected answer on `/purchase/…`,
 * and every caller treats it as "send nothing".
 */
export function analyticsPathname(input: string): string | null {
  const path = toPathname(input);
  return isAnalyticsExcludedPath(path) ? null : path;
}

/**
 * A page location safe to hand to a provider that insists on an absolute URL
 * (GA4's `page_location`). Origin plus pathname; never the real query string.
 */
export function analyticsPageLocation(origin: string, input: string): string | null {
  const path = analyticsPathname(input);
  if (path === null) return null;
  return `${origin.replace(/\/+$/, "")}${path}`;
}
