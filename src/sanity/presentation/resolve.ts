import {
  defineDocuments,
  defineLocations,
  type PresentationPluginOptions,
} from "sanity/presentation";

/**
 * Tells Studio's Presentation tool ("click-to-edit") where each kind of
 * document appears on the website, so the editor can jump between a document
 * and the pages that show it.
 */
export const resolve: PresentationPluginOptions["resolve"] = {
  // Opening one of these pages in the preview selects its main document.
  mainDocuments: defineDocuments([
    { route: "/", filter: `_id == "homePage"` },
    { route: "/albums", filter: `_id == "musicPage"` },
    { route: "/artists", filter: `_id == "artistsPage"` },
    { route: "/gallery", filter: `_id == "galleryPage"` },
    { route: "/press", filter: `_id == "pressPage"` },
    {
      route: "/albums/:slug",
      filter: `_type == "album" && slug.current == $slug`,
    },
  ]),
  locations: {
    homePage: defineLocations({ locations: [{ title: "Home", href: "/" }] }),
    musicPage: defineLocations({
      message: "The album-page labels appear on every album page",
      locations: [{ title: "Music", href: "/albums" }],
    }),
    artistsPage: defineLocations({ locations: [{ title: "Artists", href: "/artists" }] }),
    galleryPage: defineLocations({ locations: [{ title: "Gallery", href: "/gallery" }] }),
    pressPage: defineLocations({ locations: [{ title: "Press & Stories", href: "/press" }] }),
    siteNavigation: defineLocations({
      message: "Shown on every page (top menu and footer)",
      tone: "positive",
      locations: [{ title: "Home", href: "/" }],
    }),
    siteSettings: defineLocations({
      message: "Shown in the header and footer of every page",
      tone: "positive",
      locations: [{ title: "Home", href: "/" }],
    }),
    album: defineLocations({
      select: { title: "title", slug: "slug.current", featured: "featured" },
      resolve: (doc) => ({
        locations: [
          ...(doc?.slug ? [{ title: doc.title || "Untitled album", href: `/albums/${doc.slug}` }] : []),
          { title: "Music (all albums)", href: "/albums" },
          ...(doc?.featured ? [{ title: "Home page — Featured Release", href: "/" }] : []),
        ],
      }),
    }),
    galleryImage: defineLocations({
      select: { title: "title" },
      resolve: () => ({
        locations: [
          { title: "Gallery", href: "/gallery" },
          { title: "Home page", href: "/" },
        ],
      }),
    }),
    collaboration: defineLocations({
      select: { title: "name" },
      resolve: () => ({ locations: [{ title: "Artists", href: "/artists" }] }),
    }),
    pressEntry: defineLocations({
      select: { title: "title" },
      resolve: () => ({
        locations: [
          { title: "Press & Stories", href: "/press" },
          { title: "Home page", href: "/" },
        ],
      }),
    }),
  },
};
