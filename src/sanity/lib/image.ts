import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url'

/**
 * Sanity image-URL construction for the public site.
 *
 * Deliberately does NOT import `../env`. That module throws at import time
 * when the project variables are absent, which is correct for the Studio but
 * fatal here: this module is reached from `src/content/normalize/shared.ts`,
 * which every page imports, so the throw would take down the whole build in an
 * unconfigured environment rather than letting the content layer fall back to
 * placeholder media as it is designed to.
 *
 * Instead the builder is constructed lazily and only when both variables are
 * present. With no project configured, `sanityImageUrl` returns `undefined`,
 * which `toMediaAsset` already handles by rendering a placeholder frame.
 */

type ImageBuilder = ReturnType<typeof createImageUrlBuilder>

let cachedBuilder: ImageBuilder | null | undefined

function getBuilder(): ImageBuilder | null {
  if (cachedBuilder !== undefined) return cachedBuilder

  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET

  // https://www.sanity.io/docs/image-url
  cachedBuilder = projectId && dataset ? createImageUrlBuilder({ projectId, dataset }) : null
  return cachedBuilder
}

/**
 * Raw image-URL builder. Returns `null` when no Sanity project is configured —
 * callers must handle that rather than assume a builder exists.
 */
export const urlFor = (source: SanityImageSource) => getBuilder()?.image(source) ?? null

/**
 * True width ÷ height of an image after its Studio crop, or `undefined` when
 * it cannot be determined. Sanity image IDs carry the pixel size
 * (`image-<hash>-<width>x<height>-<format>`), so no asset lookup is needed.
 */
export function sanityImageAspect(
  source:
    | {
        asset?: { _ref?: string; _id?: string } | null
        crop?: { top?: number; bottom?: number; left?: number; right?: number } | null
      }
    | null
    | undefined,
): number | undefined {
  const id = source?.asset?._ref ?? source?.asset?._id
  const size = id?.match(/-(\d+)x(\d+)-[a-z0-9]+$/i)
  if (!size) return undefined

  const { top = 0, bottom = 0, left = 0, right = 0 } = source?.crop ?? {}
  const aspect = (Number(size[1]) * (1 - left - right)) / (Number(size[2]) * (1 - top - bottom))
  return Number.isFinite(aspect) && aspect > 0 ? aspect : undefined
}

export interface SanityImageOptions {
  width?: number
  height?: number
  fit?: 'clip' | 'crop' | 'fill' | 'fillmax' | 'max' | 'scale' | 'min'
  quality?: number
  /** Omit to automatically serve WebP where the browser supports it. */
  format?: 'webp' | 'jpg' | 'png' | 'pjpg'
}

/**
 * Builds a Sanity image URL honoring hotspot/crop metadata on `source`.
 * Returns `undefined` when `source` is missing, or when no Sanity project is
 * configured, so callers can fall back to placeholder media without a null
 * check at every call site.
 */
export function sanityImageUrl(
  source: SanityImageSource | null | undefined,
  options: SanityImageOptions = {},
): string | undefined {
  if (!source) return undefined

  const builder = getBuilder()
  if (!builder) return undefined

  // Explicit format wins; otherwise let the CDN auto-negotiate (WebP/AVIF
  // where supported) via `auto('format')`.
  let image = options.format ? builder.image(source).format(options.format) : builder.image(source).auto('format')

  if (options.width) image = image.width(options.width)
  if (options.height) image = image.height(options.height)
  if (options.fit) image = image.fit(options.fit)
  if (options.quality) image = image.quality(options.quality)

  return image.url()
}
