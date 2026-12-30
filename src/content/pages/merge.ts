import { RETIRED_PATHS } from "@/data/site";
import type { MediaAsset } from "@/data/types";
import { sanityImageUrl } from "@/sanity/lib/image";

/**
 * Lays Sanity page content over the built-in defaults.
 *
 * The defaults decide the *shape*: only keys that exist in the default object
 * are ever read from Sanity, and every value must match the default's type.
 * Anything missing, empty, or malformed in Sanity falls back to the default,
 * so a half-filled page document can never break a page.
 *
 * - Text: a non-empty Sanity string wins.
 * - Media slots (`{ kind: "placeholder" | "image", … }`): an uploaded Sanity
 *   image turns the slot into a real photo; otherwise the placeholder frame is
 *   kept, with any edited description/caption/credit applied to it.
 * - Lists: a non-empty Sanity list replaces the default list (so editors can
 *   add, remove and reorder items); each item is still filled in from the
 *   matching default item for anything left blank.
 * - Links to a page the site no longer has fall back to the default link, and
 *   a list containing one falls back whole: it was saved for the old menu.
 */
export function mergeContent<T>(defaults: T, sanity: unknown): T {
  return mergeValue(defaults, sanity) as T;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMediaAsset(value: unknown): value is MediaAsset {
  return isPlainObject(value) && (value.kind === "placeholder" || value.kind === "image") && "ratio" in value;
}

function isRetiredLink(value: unknown): boolean {
  if (!isPlainObject(value) || typeof value.href !== "string") return false;
  const path = value.href.trim().split(/[?#]/, 1)[0].replace(/\/+$/, "");
  return RETIRED_PATHS.includes(path);
}

function nonEmptyString(value: unknown): value is string {
  // Stega-encoded strings (click-to-edit) carry invisible characters, so test
  // for visible content rather than raw length.
  return typeof value === "string" && value.replace(/[\u200B-\u200D\uFEFF\u2060-\u2064]/g, "").trim() !== "";
}

function mergeValue(fallback: unknown, value: unknown): unknown {
  if (value === undefined || value === null) return fallback;

  if (typeof fallback === "string") return nonEmptyString(value) ? value : fallback;
  if (typeof fallback === "number") return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  if (typeof fallback === "boolean") return typeof value === "boolean" ? value : fallback;

  if (Array.isArray(fallback)) {
    if (!Array.isArray(value) || value.length === 0 || value.some(isRetiredLink)) return fallback;
    // Lists of plain strings (e.g. home section order) are taken as-is after filtering.
    if (fallback.every((item) => typeof item === "string")) {
      // Items may be plain strings or one-field objects (Studio stores the home
      // section order as draggable `{ section: "hero" }` items).
      const strings = value
        .map((item) =>
          isPlainObject(item) ? Object.entries(item).find(([k, v]) => !k.startsWith("_") && typeof v === "string")?.[1] : item,
        )
        .filter(nonEmptyString);
      return strings.length > 0 ? strings : fallback;
    }
    const template = fallback[0];
    return value
      .filter((item) => item !== null && item !== undefined)
      .map((item, index) => mergeValue(fallback[index] ?? template, item));
  }

  if (isMediaAsset(fallback)) return mergeMedia(fallback, value);

  if (isPlainObject(fallback)) {
    if (!isPlainObject(value) || isRetiredLink(value)) return fallback;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(fallback)) out[key] = mergeValue(fallback[key], value[key]);
    return out;
  }

  return fallback;
}

interface SanityPageMedia {
  image?: { asset?: unknown } | null;
  alt?: string | null;
  caption?: string | null;
  credit?: string | null;
}

function mergeMedia(fallback: MediaAsset, value: unknown): MediaAsset {
  if (!isPlainObject(value)) return fallback;
  const media = value as SanityPageMedia;
  const fallbackAlt = fallback.kind === "placeholder" ? fallback.label : fallback.alt;
  const alt = nonEmptyString(media.alt) ? media.alt : fallbackAlt;
  const caption = nonEmptyString(media.caption) ? media.caption : fallback.caption;
  const credit = nonEmptyString(media.credit) ? media.credit : fallback.credit;

  const src = media.image?.asset ? sanityImageUrl(media.image as never, { width: 1600 }) : undefined;
  if (src) {
    return { kind: "image", src, alt, ratio: fallback.ratio, caption, credit };
  }
  if (fallback.kind === "placeholder") {
    return { ...fallback, label: alt, caption, credit };
  }
  return { ...fallback, alt, caption, credit };
}
