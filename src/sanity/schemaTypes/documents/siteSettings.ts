import { defineField, defineType } from "sanity";

/**
 * Singleton document. Enforced via Studio structure (fixed document ID), not
 * a schema option — see src/sanity/structure.ts.
 */
export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site Settings",
  type: "document",
  groups: [
    { name: "basics", title: "Name & contact" },
    { name: "links", title: "Social & streaming" },
    { name: "footer", title: "Footer & shop" },
    { name: "advanced", title: "SEO" },
  ],
  fields: [
    defineField({
      name: "siteTitle",
      title: "Site title",
      group: "basics",
      description: "The site's name, shown in browser tabs and search results.",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "siteDescription",
      title: "Site description",
      group: "basics",
      description: "One sentence describing the site, used by Google when a page has no description of its own.",
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "artistName",
      title: "Artist name",
      group: "basics",
      type: "string",
      description: "Full display name, e.g. \"Andre & Renee Beeka\".",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "wordmarkPrimary",
      title: "Wordmark — primary",
      group: "basics",
      type: "string",
      description: "Top line of the logo text in the header and footer, e.g. \"Andre & Renee Beeka\".",
    }),
    defineField({
      name: "wordmarkSecondary",
      title: "Wordmark — secondary",
      group: "basics",
      type: "string",
      description: "Small second line under the logo, e.g. \"Blues \u00b7 Rock \u00b7 Soul\".",
    }),
    defineField({
      name: "contactEmail",
      title: "Contact email",
      group: "basics",
      type: "string",
      description: "The email address shown on the Contact page.",
      validation: (rule) => rule.email(),
    }),
    defineField({
      name: "generalContactLabel",
      title: "General contact label",
      group: "basics",
      type: "string",
      description: "Display label for the general contact address, e.g. \"General & press inquiries\".",
    }),
    defineField({
      name: "socialLinks",
      title: "Social links",
      group: "links",
      description: "Instagram, Facebook, YouTube, etc. Shown as icons in the footer.",
      type: "array",
      of: [{ type: "socialLink" }],
    }),
    defineField({
      name: "streamingLinks",
      title: "Streaming links",
      group: "links",
      description: "Where people can stream the music. Shown in the footer.",
      type: "array",
      of: [{ type: "streamingLink" }],
    }),
    defineField({
      name: "defaultSeo",
      title: "Default SEO",
      group: "advanced",
      description: "Fallback title, description and share image for Google and social-media previews.",
      type: "seo",
    }),
    defineField({
      name: "footerStatement",
      title: "Footer statement",
      group: "footer",
      type: "text",
      rows: 3,
      description: "A short line shown at the bottom of every page.",
    }),
    defineField({
      name: "copyrightText",
      title: "Copyright text",
      group: "footer",
      description: "E.g. \"\u00a9 2026 Andre & Renee Beeka\".",
      type: "string",
    }),
    defineField({
      name: "shippingSummary",
      title: "Shipping summary",
      group: "footer",
      type: "text",
      rows: 2,
      description: "Short shipping/ordering note shown in the \"Buy\" box on the Contact page.",
    }),
    defineField({
      name: "purchaseLaunchMessage",
      title: "Purchase launch message",
      group: "footer",
      type: "string",
      description: "Not shown on the website yet. (The note under a disabled Buy button comes from each album's Purchase links.)",
    }),
  ],
  preview: {
    prepare() {
      return { title: "Site Settings" };
    },
  },
});
