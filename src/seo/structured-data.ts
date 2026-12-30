/**
 * Structured data (schema.org / JSON-LD).
 *
 * Every builder here is deliberately conservative: it emits only claims the
 * site can already stand behind, and returns `null` rather than degrade to a
 * partial or speculative graph. Search engines treat structured data as
 * assertions by the site owner, so an unverified claim here is worse than no
 * claim at all.
 *
 * What is emitted today, and why:
 *
 * - `WebSite` and `MusicGroup` — the site's own name and URL. These restate
 *   the premise of the site itself; nothing about them is a factual claim
 *   about third parties. Both require a publishable canonical origin.
 * - `BreadcrumbList` — pure navigation structure. No factual content at all.
 *
 * What is deliberately NOT emitted, and why:
 *
 * - `MusicAlbum` / `MusicRecording` — gated on `verification === "verified"`.
 *   No album in the current content set is verified, so nothing is emitted
 *   today. That is the intended behaviour, not a gap: release dates, track
 *   listings, and artwork are still placeholder material.
 * - `Offer` — commerce is Stripe test mode. Publishing an offer would tell
 *   search engines a purchasable price exists at a URL where no real charge
 *   can be made.
 * - `sameAs` — every social link in the current content is `href: null`.
 * - `foundingDate`, `recordLabel`, `member`, `genre`, `AggregateRating`,
 *   `Review` — no verified source exists for any of them.
 * - Donation / collaborator organizations — unconfirmed by the artists.
 */
import type { Album, MediaAsset, SiteSettings } from "@/data/types";
import { absoluteUrl } from "./site-url";

/** A minimal JSON-LD node. Values are plain JSON — never functions or class instances. */
export type JsonLdNode = Record<string, unknown>;

export interface StructuredDataContext {
  settings: SiteSettings;
  /** Publishable canonical origin, or `null` when configuration is unusable. */
  origin: string | null;
}

/**
 * `WebSite` — the site as an entity. Requires an origin: a `WebSite` node
 * without a `url` is meaningless, and a fabricated one would be worse.
 */
export function buildWebSiteJsonLd({ settings, origin }: StructuredDataContext): JsonLdNode | null {
  if (!origin) return null;

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings.name,
    url: origin,
    description: settings.description,
    inLanguage: "en",
  };
}

/**
 * `MusicGroup` — the artists as a performing entity.
 *
 * Name and URL only. `@id` is the site origin plus a stable fragment so other
 * nodes can reference the same entity without inventing an external
 * identifier (no MusicBrainz ID, no Wikidata ID — we have neither).
 */
export function buildMusicGroupJsonLd({ settings, origin }: StructuredDataContext): JsonLdNode | null {
  if (!origin) return null;

  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    "@id": `${origin}#artist`,
    name: settings.name,
    url: origin,
  };
}

export interface BreadcrumbEntry {
  name: string;
  /** Internal path. Omit on the final (current-page) entry. */
  path?: string;
}

/**
 * `BreadcrumbList` — mirrors the visible breadcrumb trail. Navigation
 * structure only; it asserts nothing about content.
 */
export function buildBreadcrumbJsonLd(
  entries: readonly BreadcrumbEntry[],
  origin: string | null,
): JsonLdNode | null {
  if (!origin || entries.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: entries.map((entry, index) => {
      const item: JsonLdNode = {
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
      };
      if (entry.path) {
        const url = absoluteUrl(entry.path, origin);
        if (url) item.item = url;
      }
      return item;
    }),
  };
}

/**
 * `MusicAlbum` for a single release.
 *
 * Returns `null` unless the album is verified — see the module note. Even
 * when verified, only fields with a real source are included:
 *
 * - `name` and `url` always.
 * - `byArtist` referencing the site's own `MusicGroup` node.
 * - `description` only when non-empty.
 * - `image` only when the cover is a real image asset, never a placeholder frame.
 * - `datePublished` only as a year, and only when a plausible one is present.
 * - `numTracks` / `track` only when a track listing exists, and each track is
 *   name-only — no durations (the stored values are display strings, not the
 *   ISO 8601 durations schema.org expects) and no audio URLs (previews are
 *   excerpts, not the work).
 *
 * Never included: offers, prices, download objects, Stripe or R2 data,
 * credits, donation organizations, or collaborator relationships.
 */
export function buildMusicAlbumJsonLd(
  album: Album,
  { origin, imageUrl }: { origin: string | null; imageUrl?: string | null },
): JsonLdNode | null {
  if (!origin) return null;
  if (album.verification !== "verified") return null;

  const url = absoluteUrl(`/albums/${album.slug}`, origin);
  if (!url || !album.title) return null;

  const node: JsonLdNode = {
    "@context": "https://schema.org",
    "@type": "MusicAlbum",
    name: album.title,
    url,
    byArtist: { "@type": "MusicGroup", "@id": `${origin}#artist` },
  };

  if (album.description) node.description = album.description;
  if (imageUrl) node.image = imageUrl;

  // A year of 0 is this codebase's "unknown" marker (see normalizeAlbumCommon),
  // and anything outside a plausible recorded-music window is more likely a
  // data-entry error than a real release year.
  if (album.year >= 1900 && album.year <= 2200) {
    node.datePublished = String(album.year);
  }

  const trackNames = album.tracks.map((track) => track.title).filter(Boolean);
  if (trackNames.length > 0) {
    node.numTracks = trackNames.length;
    node.track = trackNames.map((name) => ({ "@type": "MusicRecording", name }));
  }

  return node;
}

/** The absolute cover URL usable as `image`, or `null` for placeholder frames. */
export function verifiedImageUrl(media: MediaAsset): string | null {
  if (media.kind !== "image") return null;
  return media.src.startsWith("/") ? absoluteUrl(media.src) : media.src;
}
