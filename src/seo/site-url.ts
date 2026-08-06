/**
 * Canonical site origin for *metadata* (canonical URLs, Open Graph URLs,
 * sitemap entries, robots' sitemap reference).
 *
 * This is deliberately a separate module from `src/server/origin.ts`.
 * That one answers "may this browser-submitted request proceed?" and its
 * failure mode is a 503 — loosening or restructuring it would weaken the
 * commerce and contact origin checks. This one answers "what absolute URL
 * may we publish?" and its failure mode is silence: when configuration is
 * absent or unusable we emit no canonical, no Open Graph URL, and no
 * sitemap reference rather than guessing a production domain or shipping a
 * `localhost` URL to search engines.
 *
 * Pure and non-throwing: no I/O, no `server-only` guard, so the CLI
 * diagnostics under `scripts/` can import it directly (same reasoning as
 * `src/commerce/env.ts`).
 */

/** The origin assumed during local development when nothing is configured. */
export const DEVELOPMENT_ORIGIN = "http://localhost:3000";

/** Why a configured site URL cannot be published. */
export type SiteUrlIssue =
  /** Nothing configured, and we are in production so there is no safe fallback. */
  | "notConfigured"
  /** Not parseable as a URL, or not an http(s) URL. */
  | "malformed"
  /** Parseable, but plain http in production. */
  | "insecureScheme"
  /** Parseable https, but pointing at a loopback host in production. */
  | "localhostInProduction";

export interface SiteUrlResolution {
  /** Scheme + host, no trailing slash. `null` whenever `issue` is set. */
  origin: string | null;
  issue: SiteUrlIssue | null;
  /** True when `origin` came from the development fallback, not from configuration. */
  developmentFallback: boolean;
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Validates a raw `NEXT_PUBLIC_SITE_URL` value.
 *
 * Exported separately from `getSiteUrlResolution` so tests and the preflight
 * diagnostics can exercise every branch without mutating `process.env`.
 */
export function resolveSiteUrl(
  raw: string | null | undefined,
  options: { production: boolean },
): SiteUrlResolution {
  const configured = typeof raw === "string" ? raw.trim() : "";

  if (!configured) {
    return options.production
      ? { origin: null, issue: "notConfigured", developmentFallback: false }
      : { origin: DEVELOPMENT_ORIGIN, issue: null, developmentFallback: true };
  }

  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    return { origin: null, issue: "malformed", developmentFallback: false };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { origin: null, issue: "malformed", developmentFallback: false };
  }

  if (options.production) {
    if (parsed.protocol !== "https:") {
      return { origin: null, issue: "insecureScheme", developmentFallback: false };
    }
    if (LOOPBACK_HOSTS.has(parsed.hostname)) {
      return { origin: null, issue: "localhostInProduction", developmentFallback: false };
    }
  }

  // `URL.origin` is already normalized: no trailing slash, no path, no
  // credentials, default ports dropped.
  return { origin: parsed.origin, issue: null, developmentFallback: false };
}

export function getSiteUrlResolution(): SiteUrlResolution {
  return resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, {
    production: process.env.NODE_ENV === "production",
  });
}

/**
 * The origin to publish in metadata, or `null` when there isn't a usable one.
 * Callers must omit the metadata field entirely on `null` — never substitute
 * a placeholder domain.
 */
export function getMetadataOrigin(): string | null {
  return getSiteUrlResolution().origin;
}

/**
 * Normalizes an internal path to the single canonical form the sitemap,
 * canonical tags, and route registry all agree on: leading slash, no trailing
 * slash (except the root), no query string, no fragment.
 *
 * Only ever called with paths this codebase owns — never with anything a
 * browser supplied.
 */
export function normalizePath(path: string): string {
  const withoutQuery = path.split(/[?#]/)[0];
  const withLeadingSlash = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, "/");
  if (collapsed === "/") return "/";
  return collapsed.replace(/\/+$/, "") || "/";
}

/**
 * Joins an internal path onto the canonical origin. Returns `null` when no
 * publishable origin exists, so the caller omits the field.
 */
export function absoluteUrl(path: string, origin: string | null = getMetadataOrigin()): string | null {
  if (!origin) return null;
  const normalized = normalizePath(path);
  return normalized === "/" ? origin : `${origin}${normalized}`;
}
