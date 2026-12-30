import { defineArrayMember, defineField, defineType } from "sanity";
import {
  artistsPageDefaults,
  galleryPageDefaults,
  HOME_SECTIONS,
  homePageDefaults,
  musicPageDefaults,
  pressPageDefaults,
  siteNavigationDefaults,
} from "../../../content/pages/defaults";
import { definePage } from "./build";

/** A photo slot on a page. Empty photo = keep the designed placeholder frame. */
export const pageMedia = defineType({
  name: "pageMedia",
  title: "Photo",
  type: "object",
  fields: [
    defineField({
      name: "image",
      title: "Photo",
      type: "image",
      options: { hotspot: true },
      description: "Click Upload or drag a photo here. Use the crop button to keep the important part in view.",
    }),
    defineField({
      name: "alt",
      title: "Describe the photo",
      type: "string",
      description: "A few words about what's in the photo, for screen readers and Google.",
    }),
    defineField({ name: "caption", title: "Caption", type: "string", description: "Optional. Shown with the photo." }),
    defineField({ name: "credit", title: "Photo credit", type: "string", description: "Optional, e.g. \"Photo © Jane Smith\"." }),
  ],
  preview: {
    select: { title: "alt", subtitle: "caption", media: "image" },
    prepare: ({ title, subtitle, media }) => ({ title: title || "Photo", subtitle, media }),
  },
});

const HOME_SECTION_TITLES: Record<(typeof HOME_SECTIONS)[number], string> = {
  hero: "Top of page (hero)",
  featuredRelease: "Featured release",
  contactSheet: "Photo strip",
  press: "Press & stories",
};

export const homePage = definePage({
  name: "homePage",
  title: "Home page",
  description: "Everything on the home page except albums, photos and press entries, which have their own folders.",
  defaults: homePageDefaults,
  skipKeys: ["sections"],
  sectionTitles: HOME_SECTION_TITLES,
  extraFields: [
    defineField({
      name: "sections",
      title: "Sections on the home page",
      group: "layout",
      description:
        "Drag ⠿ to change the order. Remove a section (⋯ → Remove) to hide it; add it back with \"Add item\". Leave the list empty to use the original order.",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "homeSection",
          fields: [
            defineField({
              name: "section",
              title: "Section",
              type: "string",
              options: {
                list: HOME_SECTIONS.map((value) => ({ value, title: HOME_SECTION_TITLES[value] })),
              },
              validation: (rule) => rule.required(),
            }),
          ],
          preview: {
            select: { section: "section" },
            prepare: ({ section }) => ({
              title: HOME_SECTION_TITLES[section as keyof typeof HOME_SECTION_TITLES] ?? "Choose a section",
            }),
          },
        }),
      ],
      validation: (rule) =>
        rule.custom((items: Array<{ section?: string }> | undefined) => {
          if (!items) return true;
          const seen = new Set<string>();
          for (const item of items) {
            if (item?.section && seen.has(item.section)) return "Each section can only appear once.";
            if (item?.section) seen.add(item.section);
          }
          return true;
        }),
    }),
  ],
});

export const musicPage = definePage({
  name: "musicPage",
  title: "Music pages",
  description: "Text on the Music page and the labels shared by every album page. Album details are in the Albums folder.",
  defaults: musicPageDefaults,
  sectionTitles: { catalog: "Music page (top)", albumPage: "Album page labels" },
});

export const artistsPage = definePage({
  name: "artistsPage",
  title: "Artists page",
  description: "Text on the Artists page. The musicians, photos and articles are in the Artists folder.",
  defaults: artistsPageDefaults,
  sectionTitles: { hero: "Top of page", list: "List of artists", seo: "Search engines (Google)" },
});

export const galleryPage = definePage({
  name: "galleryPage",
  title: "Gallery page",
  description: "Text on the Gallery page. The photos themselves are in the Gallery folder.",
  defaults: galleryPageDefaults,
  sectionTitles: { hero: "Top of page", seo: "Search engines (Google)" },
});

export const pressPage = definePage({
  name: "pressPage",
  title: "Press & Stories page",
  description: "Text on the Press & Stories page. The entries themselves are in the Press & Stories folder.",
  defaults: pressPageDefaults,
  sectionTitles: { hero: "Top of page", cards: "Card labels" },
});

export const siteNavigation = definePage({
  name: "siteNavigation",
  title: "Menus & 404 page",
  description: "The menu at the top of every page, the footer links, and the \"page not found\" page.",
  defaults: siteNavigationDefaults,
  sectionTitles: { header: "Top menu", footer: "Footer", notFound: "Page not found (404)" },
});

export const PAGE_TYPES = [homePage, musicPage, artistsPage, galleryPage, pressPage, siteNavigation];
export const PAGE_TYPE_NAMES = PAGE_TYPES.map((t) => t.name);
