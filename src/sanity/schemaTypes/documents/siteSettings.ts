import { defineField, defineType } from "sanity";

/**
 * Singleton document. Enforced via Studio structure (fixed document ID), not
 * a schema option — see src/sanity/structure.ts.
 */
export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site Settings",
  type: "document",
  fields: [
    defineField({
      name: "siteTitle",
      title: "Site title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "siteDescription",
      title: "Site description",
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "artistName",
      title: "Artist name",
      type: "string",
      description: "Full display name, e.g. \"Andre & Renee Beeka\".",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "wordmarkPrimary",
      title: "Wordmark — primary",
      type: "string",
      description: "First line of the header/footer wordmark.",
    }),
    defineField({
      name: "wordmarkSecondary",
      title: "Wordmark — secondary",
      type: "string",
      description: "Second line of the header/footer wordmark.",
    }),
    defineField({
      name: "contactEmail",
      title: "Contact email",
      type: "string",
      description: "Not required during prototype development.",
      validation: (rule) => rule.email(),
    }),
    defineField({
      name: "generalContactLabel",
      title: "General contact label",
      type: "string",
      description: "Display label for the general contact address, e.g. \"General & press inquiries\".",
    }),
    defineField({
      name: "socialLinks",
      title: "Social links",
      type: "array",
      of: [{ type: "socialLink" }],
    }),
    defineField({
      name: "streamingLinks",
      title: "Streaming links",
      type: "array",
      of: [{ type: "streamingLink" }],
    }),
    defineField({
      name: "defaultSeo",
      title: "Default SEO",
      type: "seo",
    }),
    defineField({
      name: "footerStatement",
      title: "Footer statement",
      type: "text",
      rows: 3,
      description: "Site-wide legal/editorial line shown in the footer.",
    }),
    defineField({
      name: "copyrightText",
      title: "Copyright text",
      type: "string",
    }),
    defineField({
      name: "shippingSummary",
      title: "Shipping summary",
      type: "text",
      rows: 2,
      description: "Placeholder shipping/delivery copy until confirmed business policy exists.",
    }),
    defineField({
      name: "purchaseLaunchMessage",
      title: "Purchase launch message",
      type: "string",
      description: "E.g. \"Online purchasing will be available at launch.\"",
    }),
  ],
  preview: {
    prepare() {
      return { title: "Site Settings" };
    },
  },
});
