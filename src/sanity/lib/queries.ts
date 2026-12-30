import { defineQuery } from "next-sanity";

/**
 * Centralized GROQ queries for the Beeka site content layer.
 *
 * Only published documents are ever queried (no draft-mode / preview
 * handling here — see README "Draft and published content"). Keep query
 * names unique across the codebase; TypeGen uses them as type names.
 */

/* -------------------------------------------------------------------------- */
/* Fragments                                                                   */
/* -------------------------------------------------------------------------- */

const imageFields = /* groq */ `{ asset, hotspot, crop }`;

const verificationFields = /* groq */ `{ status, note, verifiedAt, verifiedBy }`;

const seoFields = /* groq */ `{
  metaTitle,
  metaDescription,
  socialImage ${imageFields},
  canonicalUrl,
  noIndex
}`;

const albumSummaryFields = /* groq */ `{
  _id,
  title,
  "slug": slug.current,
  coverImage ${imageFields},
  coverAlt,
  releaseDate,
  releaseYear,
  shortDescription,
  availability,
  featured,
  formats[]{
    id, label, formatType, price, currency, physical, enabled, displayOrder,
    commerceEnabled, stripePriceId, stripeProductId, unitAmount,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus,
    verification ${verificationFields}
  },
  // Included on the summary too (not just the detail payload) so catalogue
  // cards can show the cause badge and pages like /contact can list every
  // active commitment without a second per-album fetch.
  donationCommitment{
    enabled, contributionType, percentage, fixedAmount, currency, calculationBasis,
    organizationName, organizationUrl, startDate, endDate, disclosure, retailPurchaseDisclaimer,
    verification ${verificationFields}
  },
  verification ${verificationFields}
}`;

const albumDetailFields = /* groq */ `{
  _id,
  _updatedAt,
  title,
  "slug": slug.current,
  coverImage ${imageFields},
  coverAlt,
  releaseDate,
  releaseYear,
  shortDescription,
  fullDescription,
  formats[]{
    id, label, formatType, price, currency, physical, enabled, displayOrder,
    commerceEnabled, stripePriceId, stripeProductId, unitAmount,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus,
    verification ${verificationFields}
  },
  availability,
  featured,
  featuredPreviewTrackId,
  // Preview clips are PUBLIC promotional assets: the file URL is a plain
  // Sanity CDN URL the browser fetches directly. Nothing about the paid
  // package (r2ObjectKey, downloadFilename) is projected here, and the two
  // must never be crossed — see src/content/normalize/preview.ts.
  // The commerce fields below are the INDIVIDUAL-TRACK counterpart of the
  // album-format fields above: r2ObjectKey here is the private full-quality
  // audio file for this one track, never the preview clip and never the
  // full-album ZIP. Like the format fields they are projected for the
  // server's readiness resolver only — normalizeTracks keeps just the public
  // display summary, so no Stripe or R2 value survives into the UI.
  tracks[]{
    id, trackNumber, title, duration, previewEnabled,
    "previewFileUrl": previewFile.asset->url,
    previewExternalUrl,
    previewLabel,
    previewApproxSeconds,
    individualSaleEnabled, stripePriceId, stripeProductId, unitAmount, currency,
    r2ObjectKey, downloadFilename, contentType, approxFileSizeBytes, downloadEnabled,
    commerceVerificationStatus,
    verification ${verificationFields}
  },
  credits[]{
    role, names, displayOrder,
    verification ${verificationFields}
  },
  linerNotes,
  recordingNotes,
  purchase[]{
    kind, url, provider, note, enabled,
    verification ${verificationFields}
  },
  streamingLinks[]{ platform, label, url, displayOrder },
  donationCommitment{
    enabled, contributionType, percentage, fixedAmount, currency, calculationBasis,
    organizationName, organizationUrl, startDate, endDate, disclosure, retailPurchaseDisclaimer,
    verification ${verificationFields}
  },
  seo ${seoFields},
  verification ${verificationFields}
}`;

/* -------------------------------------------------------------------------- */
/* Site settings                                                              */
/* -------------------------------------------------------------------------- */

export const SITE_SETTINGS_QUERY = defineQuery(/* groq */ `
  *[_id == "siteSettings"][0]{
    siteTitle,
    siteDescription,
    artistName,
    wordmarkPrimary,
    wordmarkSecondary,
    contactEmail,
    generalContactLabel,
    socialLinks[]{ platform, label, url, displayOrder },
    streamingLinks[]{ platform, label, url, displayOrder },
    defaultSeo ${seoFields},
    footerStatement,
    copyrightText,
    shippingSummary,
    purchaseLaunchMessage
  }
`);

/* -------------------------------------------------------------------------- */
/* Artist profiles                                                            */
/* -------------------------------------------------------------------------- */

export const ARTIST_PROFILES_QUERY = defineQuery(/* groq */ `
  *[_type == "artistProfile"] | order(displayOrder asc){
    _id,
    name,
    "slug": slug.current,
    profileType,
    role,
    shortBiography,
    fullBiography,
    portrait ${imageFields},
    portraitAlt,
    featuredQuote{ text, attribution, verification ${verificationFields} },
    displayOrder,
    verification ${verificationFields}
  }
`);

/* -------------------------------------------------------------------------- */
/* Albums                                                                     */
/* -------------------------------------------------------------------------- */

export const FEATURED_ALBUM_QUERY = defineQuery(/* groq */ `
  *[_type == "album" && featured == true && defined(slug.current)] | order(releaseDate desc)[0] ${albumDetailFields}
`);

// Only albums with a real slug are listed — a card with no valid slug would
// otherwise link to a page that can never resolve (see normalizeAlbumSummary).
export const ALBUMS_QUERY = defineQuery(/* groq */ `
  *[_type == "album" && defined(slug.current)] | order(releaseDate desc) ${albumSummaryFields}
`);

export const ALBUM_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "album" && defined(slug.current)].slug.current
`);

export const ALBUM_BY_SLUG_QUERY = defineQuery(/* groq */ `
  *[_type == "album" && slug.current == $slug][0] ${albumDetailFields}
`);

export const RELATED_ALBUMS_QUERY = defineQuery(/* groq */ `
  *[_type == "album" && slug.current == $slug][0].relatedAlbums[]-> ${albumSummaryFields}
`);

/* -------------------------------------------------------------------------- */
/* Collaborations                                                             */
/* -------------------------------------------------------------------------- */

const collaborationFields = /* groq */ `{
  _id,
  name,
  "slug": slug.current,
  eraLabel,
  startYear,
  endYear,
  relationshipType,
  relationshipDescription,
  image ${imageFields},
  imageAlt,
  displayOrder,
  featured,
  verification ${verificationFields}
}`;

export const FEATURED_COLLABORATIONS_QUERY = defineQuery(/* groq */ `
  *[_type == "collaboration" && featured == true] | order(displayOrder asc) ${collaborationFields}
`);

export const COLLABORATIONS_QUERY = defineQuery(/* groq */ `
  *[_type == "collaboration"] | order(displayOrder asc) ${collaborationFields}
`);

/* -------------------------------------------------------------------------- */
/* Gallery                                                                    */
/* -------------------------------------------------------------------------- */

const galleryImageFields = /* groq */ `{
  _id,
  title,
  "slug": slug.current,
  mediaType,
  "videoUrl": video.asset->url,
  image ${imageFields},
  altText,
  caption,
  photographer,
  credit,
  category,
  aspectRatio,
  treatment,
  featured,
  displayOrder,
  verification ${verificationFields}
}`;

export const GALLERY_CATEGORIES_QUERY = defineQuery(/* groq */ `
  array::unique(*[_type == "galleryImage" && defined(category)].category)
`);

export const FEATURED_GALLERY_IMAGES_QUERY = defineQuery(/* groq */ `
  *[_type == "galleryImage" && featured == true && coalesce(mediaType, "photo") != "video"] | order(displayOrder asc) ${galleryImageFields}
`);

export const GALLERY_IMAGES_BY_CATEGORY_QUERY = defineQuery(/* groq */ `
  *[_type == "galleryImage" && (!defined($category) || category == $category)] | order(displayOrder asc) ${galleryImageFields}
`);

/* -------------------------------------------------------------------------- */
/* Press & stories                                                            */
/* -------------------------------------------------------------------------- */

const pressEntrySummaryFields = /* groq */ `{
  _id,
  title,
  "slug": slug.current,
  entryType,
  excerpt,
  coverImage ${imageFields},
  coverAlt,
  publicationName,
  authorName,
  publishedAt,
  externalUrl,
  featured,
  verification ${verificationFields}
}`;

export const FEATURED_PRESS_ENTRIES_QUERY = defineQuery(/* groq */ `
  *[_type == "pressEntry" && featured == true] | order(publishedAt desc) ${pressEntrySummaryFields}
`);

export const PRESS_ENTRIES_QUERY = defineQuery(/* groq */ `
  *[_type == "pressEntry"] | order(publishedAt desc) ${pressEntrySummaryFields}
`);

export const PRESS_ENTRY_BY_SLUG_QUERY = defineQuery(/* groq */ `
  *[_type == "pressEntry" && slug.current == $slug][0]{
    ...${pressEntrySummaryFields},
    body,
    relatedAlbum-> ${albumSummaryFields},
    seo ${seoFields}
  }
`);
