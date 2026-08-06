/**
 * `robots.txt` policy.
 *
 * Two behaviours, chosen by `resolveIndexingPolicy`:
 *
 * **Production** (production build, not a preview deployment, valid https
 * origin): `Allow: /` with an explicit `Disallow` for each non-public prefix,
 * plus a `Sitemap:` reference. The allow-everything default is deliberate —
 * the risk here is over-blocking, and a `Disallow` list that has to be
 * maintained in step with the routes is exactly what the shared registry in
 * `src/seo/routes.ts` prevents.
 *
 * **Everything else** (development, preview deployments, or a production
 * build whose site URL is unusable): `Disallow: /`. No `Sitemap:` line is
 * emitted, because there is no URL that would be correct to publish.
 *
 * Note that `robots.txt` governs *crawling*, not indexing — a disallowed URL
 * can still appear in results if it is linked from elsewhere. That is why the
 * routes that genuinely must not be indexed (`/purchase/success`,
 * `/design-system`) also carry a page-level `robots: noindex`, which is
 * enforced by the metadata tests. The two mechanisms are complementary, and
 * neither is a substitute for the other.
 */
import type { MetadataRoute } from "next";
import type { IndexingPolicy } from "./indexing";
import { NON_PUBLIC_PATH_PREFIXES } from "./routes";
import { absoluteUrl } from "./site-url";

export function buildRobots(policy: IndexingPolicy): MetadataRoute.Robots {
  if (policy.mode !== "production" || !policy.origin) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  const sitemapUrl = absoluteUrl("/sitemap.xml", policy.origin);

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Bare prefixes, not `/studio/`: robots.txt matching is prefix-based,
      // so `/studio` covers both the route itself and everything beneath it,
      // whereas a trailing slash would leave `/studio` exactly crawlable. No
      // public route shares a prefix with any of these.
      disallow: [...NON_PUBLIC_PATH_PREFIXES],
    },
    ...(sitemapUrl ? { sitemap: sitemapUrl } : {}),
  };
}
