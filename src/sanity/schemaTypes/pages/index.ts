import { defineArrayMember, defineField, defineType } from "sanity";
import {
  aboutPageDefaults,
  contactPageDefaults,
  galleryPageDefaults,
  HOME_SECTIONS,
  homePageDefaults,
  musicPageDefaults,
  pressPageDefaults,
  siteNavigationDefaults,
  yearsPageDefaults,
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
  listen: "Listen (audio previews)",
  partnership: "The partnership",
  acrossTheYears: "Across the Years preview",
  contactSheet: "Photo strip",
  press: "Press & stories",
  stayConnected: "Stay connected",
};

export const homePage = definePage({
  name: "homePage",
  title: "Home page",
  description: "Everything on the home page except albums, artists, photos and press entries, which have their own folders.",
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

export const aboutPage = definePage({
  name: "aboutPage",
  title: "Our Story page",
  description: "Text and photos on the Our Story page. The artist biographies themselves are in the Artists folder.",
  defaults: aboutPageDefaults,
  sectionTitles: { hero: "Top of page", biography: "Biography section", press: "Press section", seo: "Search engines (Google)" },
});

export const musicPage = definePage({
  name: "musicPage",
  title: "Music pages",
  description: "Text on the Music page and the labels shared by every album page. Album details are in the Albums folder.",
  defaults: musicPageDefaults,
  sectionTitles: { catalog: "Music page (top)", albumPage: "Album page labels" },
});

export const yearsPage = definePage({
  name: "yearsPage",
  title: "Across the Years page",
  description: "Text and photos on the Across the Years page. The entries themselves are in the Collaborations folder.",
  defaults: yearsPageDefaults,
  sectionTitles: { hero: "Top of page", archive: "Archive list", roadCase: "From the road cases", seo: "Search engines (Google)" },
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

export const contactPage = definePage({
  name: "contactPage",
  title: "Contact page",
  description: "Everything on the Contact page, including the contact form's labels and messages.",
  defaults: contactPageDefaults,
  sectionTitles: {
    hero: "Top of page",
    support: "Ways to support (three boxes)",
    musicWithPurpose: "Music with purpose",
    form: "Contact form",
    seo: "Search engines (Google)",
  },
});

export const siteNavigation = definePage({
  name: "siteNavigation",
  title: "Menus & 404 page",
  description: "The menu at the top of every page, the footer links, and the \"page not found\" page.",
  defaults: siteNavigationDefaults,
  sectionTitles: { header: "Top menu", footer: "Footer", notFound: "Page not found (404)" },
});

export const PAGE_TYPES = [homePage, aboutPage, musicPage, yearsPage, galleryPage, pressPage, contactPage, siteNavigation];
export const PAGE_TYPE_NAMES = PAGE_TYPES.map((t) => t.name);
