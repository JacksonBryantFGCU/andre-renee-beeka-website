/**
 * Content-source layer.
 *
 * Every function here returns data already shaped to the `src/data/types.ts`
 * UI contracts — pages can call these instead of importing the static
 * placeholder modules under `src/data/` without any component changes.
 *
 * Each function transparently falls back to placeholder content when Sanity
 * is unconfigured, empty, or briefly unreachable. See `src/content/fetch.ts`
 * for the fallback strategy and `src/content/normalize/` for the Sanity →
 * UI-contract conversions.
 *
 * Not yet wired into any page — see README "How the future page-wiring
 * phase will work".
 */
export { getSiteSettings } from "./site";
export type { SiteContent } from "./site";
export { getArtists, getPartnershipBiography, getQuotes } from "./artists";
export {
  getAlbumBySlug,
  getAlbums,
  getAlbumSlugs,
  getFeaturedAlbum,
  getRelatedAlbums,
} from "./albums";
export { getCollaborations, getFeaturedCollaborations } from "./collaborations";
export { getFeaturedGalleryImages, getGalleryCollections, getGalleryImages } from "./gallery";
export { getFeaturedPressEntries, getPressEntries, getPressEntryBySlug } from "./press";
