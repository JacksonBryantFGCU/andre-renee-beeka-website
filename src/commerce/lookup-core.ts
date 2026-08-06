import { resolveCommerceReadiness } from "./readiness";
import { mapSanityFormatToTrustedCommerceFormat, type RawSanityCommerceFormat } from "./sanity-mapping";
import type { CommerceLookupResult } from "./types";

/**
 * Pure, CLI-safe trusted commerce lookup. This module deliberately does NOT
 * `import "server-only"` — see the architecture note in `./r2-client.ts`.
 * Application route handlers and server components should import
 * `./lookup.ts` (the guarded wrapper), never this file directly. CLI
 * scripts must do the opposite.
 *
 * `getTrustedCommerceFormat` is the one place a future Checkout Session
 * (Phase 7C) or download endpoint (Phase 7D) should resolve pricing/
 * fulfillment configuration from — it reuses the site's existing
 * `ALBUM_BY_SLUG_QUERY` (no scattered GROQ), and fails closed: it only
 * returns `ok: true` when the same readiness resolver the public site uses
 * says the format is fully configured and verified (`testReady`). A future
 * caller must not build a fallback path around a non-`ok` result — a
 * `false` here means "do not sell/deliver this."
 */

interface RawSanityAlbumForLookup {
  _id: string;
  slug: string | null;
  formats: Array<RawSanityCommerceFormat> | null;
}

const LOOKUP_PROJECTION = /* groq */ `{
  _id,
  "slug": slug.current,
  formats[]{
    id, formatType, commerceEnabled, stripePriceId, stripeProductId, unitAmount, currency,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus
  }
}`;

export async function getTrustedCommerceFormat(
  albumSlug: string,
  formatId: string,
): Promise<CommerceLookupResult> {
  // Relative imports, not the `@/*` path alias: this module must also be
  // importable directly by `sanity exec`/tsx CLI scripts, which do not
  // resolve tsconfig path aliases the way Next's webpack build does.
  const { isSanityConfigured } = await import("../sanity/lib/env-check");
  if (!isSanityConfigured()) {
    return { ok: false, reason: "sanityUnconfigured" };
  }

  const { client } = await import("../sanity/lib/client");
  const album = await client.fetch<RawSanityAlbumForLookup | null>(
    /* groq */ `*[_type == "album" && slug.current == $slug][0] ${LOOKUP_PROJECTION}`,
    { slug: albumSlug },
  );

  if (!album) {
    return { ok: false, reason: "albumNotFound" };
  }

  const rawFormat = (album.formats ?? []).find((f) => f.id === formatId);
  if (!rawFormat) {
    return { ok: false, reason: "formatNotFound" };
  }

  const format = mapSanityFormatToTrustedCommerceFormat(rawFormat);
  const readiness = resolveCommerceReadiness(format);

  if (readiness.state !== "testReady") {
    return { ok: false, reason: "notReady", readinessReason: readiness.reason };
  }

  return {
    ok: true,
    lookup: { ...format, albumId: album._id, albumSlug: album.slug ?? albumSlug },
  };
}
