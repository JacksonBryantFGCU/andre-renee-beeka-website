/**
 * Whether this deployment should be indexed at all.
 *
 * Three environments serve the same code and must behave differently:
 *
 * - **Local development** — reachable only from the developer's machine, but
 *   crawlers do sometimes reach dev servers exposed through a tunnel, and a
 *   `localhost` sitemap reference is meaningless in every case. Discouraged.
 * - **Preview deployments** — real public URLs serving real-looking content.
 *   Indexing one means the production site competes with a near-duplicate it
 *   does not control the lifetime of. Discouraged.
 * - **Production with a valid https origin** — the only case that should be
 *   crawled.
 *
 * Production is opt-*in*: anything that is not demonstrably production with a
 * publishable origin is discouraged from indexing. The failure mode of
 * getting this wrong in the safe direction is a site that has to be
 * re-submitted to search engines; in the unsafe direction it is a preview
 * deployment ranking above the real one.
 */
import { resolveSiteUrl, type SiteUrlResolution } from "./site-url";

export type IndexingMode = "production" | "discouraged";

export interface IndexingPolicy {
  mode: IndexingMode;
  /** Publishable origin, or `null`. `null` also forces `discouraged`. */
  origin: string | null;
  /** Short machine-readable explanation, surfaced by the launch diagnostics. */
  reason:
    | "productionOrigin"
    | "notProductionBuild"
    | "previewDeployment"
    | "siteUrlUnusable";
}

export interface IndexingEnvironment {
  nodeEnv: string | undefined;
  siteUrl: string | undefined;
  /**
   * The host's deployment-stage variable when one is present. Vercel sets
   * `VERCEL_ENV` to `production` | `preview` | `development`; other hosts
   * leave it unset, in which case only `NODE_ENV` and the site URL decide.
   */
  deploymentEnv: string | undefined;
}

export function readIndexingEnvironment(): IndexingEnvironment {
  return {
    nodeEnv: process.env.NODE_ENV,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    deploymentEnv: process.env.VERCEL_ENV,
  };
}

export function resolveIndexingPolicy(env: IndexingEnvironment): IndexingPolicy {
  const production = env.nodeEnv === "production";
  const resolution: SiteUrlResolution = resolveSiteUrl(env.siteUrl, { production });

  if (!production) {
    return { mode: "discouraged", origin: null, reason: "notProductionBuild" };
  }
  if (env.deploymentEnv && env.deploymentEnv !== "production") {
    return { mode: "discouraged", origin: null, reason: "previewDeployment" };
  }
  if (!resolution.origin) {
    return { mode: "discouraged", origin: null, reason: "siteUrlUnusable" };
  }

  return { mode: "production", origin: resolution.origin, reason: "productionOrigin" };
}

export function getIndexingPolicy(): IndexingPolicy {
  return resolveIndexingPolicy(readIndexingEnvironment());
}
