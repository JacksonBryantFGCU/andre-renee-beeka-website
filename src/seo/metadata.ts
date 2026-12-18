/**
 * The site's one metadata builder.
 *
 * Every route calls `buildRouteMetadata` instead of assembling a `Metadata`
 * object by hand, so title templating, canonical URLs, Open Graph, Twitter
 * cards, and robots directives have a single definition and cannot drift
 * apart page by page.
 *
 * Safety rules encoded here rather than left to call sites:
 *
 * - The site name is appended by the title template. Route titles are plain
 *   ("Gallery"), never "Gallery | Andre & Renee Beeka", so the name can never
 *   appear twice.
 * - No field is ever emitted as `undefined` or as an empty string — an absent
 *   value means the key is omitted.
 * - Canonical and Open Graph URLs are omitted entirely when there is no
 *   publishable origin (see `site-url.ts`). Nothing here ever guesses a
 *   production domain or publishes a `localhost` URL.
 * - Social images are passed in only when a real asset exists. There is no
 *   default site image, because the project has no approved one — a missing
 *   image is better than a broken one.
 *
 * This module is pure: it reads no environment and fetches nothing, so every
 * branch above is directly testable. The content-fetching wrappers pages
 * actually call live in `route-metadata.ts`.
 */
import type { Metadata } from "next";
import type { SiteSettings } from "@/data/types";
import { findPublicRoute } from "./routes";
import { absoluteUrl } from "./site-url";

/** Separator between a route title and the site name. Used by the template and by OG titles. */
const TITLE_SEPARATOR = " — ";

export interface SeoContext {
  settings: SiteSettings;
  siteName: string;
  /** The `<title>` used when a route supplies none — the site's own default. */
  defaultTitle: string;
  /** `%s`-style template the root layout registers. */
  titleTemplate: string;
  description: string;
  /** Publishable canonical origin, or `null`. */
  origin: string | null;
}

/**
 * Removes the invisible click-to-edit markers that preview mode adds to
 * Sanity text, so they never reach <title>, meta tags or structured data.
 * Outside preview mode there are none and this changes nothing.
 */
const STEGA_CHARS = /[\u200B-\u200D\u2060-\u2064\uFEFF]/g;
export function cleanText<T extends string | undefined | null>(value: T): T {
  return (typeof value === "string" ? value.replace(STEGA_CHARS, "") : value) as T;
}

export function createSeoContext(rawSettings: SiteSettings, origin: string | null): SeoContext {
  const settings: SiteSettings = {
    ...rawSettings,
    name: cleanText(rawSettings.name),
    tagline: cleanText(rawSettings.tagline),
    description: cleanText(rawSettings.description),
    legalNotice: cleanText(rawSettings.legalNotice),
    copyright: cleanText(rawSettings.copyright),
  };
  return {
    settings,
    siteName: settings.name,
    defaultTitle: `${settings.name}${TITLE_SEPARATOR}${settings.tagline}`,
    titleTemplate: `%s${TITLE_SEPARATOR}${settings.name}`,
    description: settings.description,
    origin,
  };
}

export interface SocialImage {
  url: string;
  alt: string;
}

export interface RouteMetadataInput {
  /**
   * Plain route title, without the site name.
   *
   * Omit for any route in `PUBLIC_ROUTES` — the title is taken from the
   * registry, so a fixed route's title is defined in exactly one place and
   * the sitemap, breadcrumbs, and `<title>` can never disagree. Supply it
   * only for routes the registry does not cover: album details, the
   * Checkout return page, and the design-system page.
   */
  title?: string;
  description?: string;
  /** Canonical path for this route, e.g. `/albums/two-rivers`. */
  path: string;
  /**
   * Absolute social image. Supply only when a real asset exists; there is no
   * fallback image.
   */
  image?: SocialImage | null;
  /** Open Graph `og:type`. Defaults to `website`. */
  openGraphType?: "website" | "music.album";
  /** Keeps the route out of search results. Used by `/purchase/success` and `/design-system`. */
  noIndex?: boolean;
}

/**
 * Resolves the full title a social-network preview should show. Open Graph
 * titles are not run through Next.js' `title.template`, so the site name has
 * to be composed here explicitly.
 */
export function resolveSocialTitle(context: SeoContext, title?: string): string {
  return title ? `${title}${TITLE_SEPARATOR}${context.siteName}` : context.defaultTitle;
}

/**
 * The plain route title to use, resolving from the registry when the caller
 * did not supply one. `undefined` means "use the site's default title", which
 * is what the home page wants.
 */
export function resolveRouteTitle(input: RouteMetadataInput): string | undefined {
  if (input.title) return input.title;

  const registered = findPublicRoute(input.path);
  if (!registered || registered.usesSiteDefaultTitle) return undefined;
  return registered.title;
}

export function buildRouteMetadata(context: SeoContext, rawInput: RouteMetadataInput): Metadata {
  const input: RouteMetadataInput = {
    ...rawInput,
    ...(rawInput.title !== undefined ? { title: cleanText(rawInput.title) } : {}),
    ...(rawInput.description !== undefined ? { description: cleanText(rawInput.description) } : {}),
    ...(rawInput.image ? { image: { ...rawInput.image, alt: cleanText(rawInput.image.alt) } } : {}),
  };
  const description = input.description?.trim() || context.description;
  const canonical = absoluteUrl(input.path, context.origin);
  const title = resolveRouteTitle(input);
  const socialTitle = resolveSocialTitle(context, title);
  const images = input.image ? [{ url: input.image.url, alt: input.image.alt }] : undefined;

  const metadata: Metadata = {
    description,
    openGraph: {
      title: socialTitle,
      description,
      siteName: context.siteName,
      type: input.openGraphType ?? "website",
      locale: "en_US",
      // Only set when there is a publishable origin.
      ...(canonical ? { url: canonical } : {}),
      ...(images ? { images } : {}),
    },
    twitter: {
      // Album artwork is 4:5 portrait by design, and general pages have no
      // image at all, so the large-image card would either crop badly or
      // render as a bare summary anyway.
      card: "summary",
      title: socialTitle,
      description,
      ...(images ? { images } : {}),
    },
  };

  if (title) metadata.title = title;
  if (canonical) metadata.alternates = { canonical };
  if (input.noIndex) metadata.robots = { index: false, follow: false };

  return metadata;
}
