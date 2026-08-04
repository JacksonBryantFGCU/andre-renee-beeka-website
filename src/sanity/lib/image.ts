import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url'

import { dataset, projectId } from '../env'

// https://www.sanity.io/docs/image-url
const builder = createImageUrlBuilder({ projectId, dataset })

export const urlFor = (source: SanityImageSource) => {
  return builder.image(source)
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
 * Returns `undefined` when `source` is missing so callers can fall back to
 * placeholder media without a null check at every call site.
 */
export function sanityImageUrl(
  source: SanityImageSource | null | undefined,
  options: SanityImageOptions = {},
): string | undefined {
  if (!source) return undefined

  // Explicit format wins; otherwise let the CDN auto-negotiate (WebP/AVIF
  // where supported) via `auto('format')`.
  let image = options.format ? builder.image(source).format(options.format) : builder.image(source).auto('format')

  if (options.width) image = image.width(options.width)
  if (options.height) image = image.height(options.height)
  if (options.fit) image = image.fit(options.fit)
  if (options.quality) image = image.quality(options.quality)

  return image.url()
}
