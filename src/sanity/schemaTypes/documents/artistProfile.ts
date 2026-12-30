import { defineField, defineType } from "sanity";

export const artistProfile = defineType({
  name: "artistProfile",
  title: "Andre & Renee profile (not shown)",
  type: "document",
  groups: [
    { name: "basics", title: "Basics" },
    { name: "bio", title: "Biography & quote" },
    { name: "advanced", title: "Advanced" },
  ],
  fields: [
    defineField({
      name: "name",
      title: "Name",
      group: "basics",
      description: "Full name as it should appear on the site.",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      group: "basics",
      description: "Short web-friendly ID. Click \"Generate\" to make it from the name.",
      type: "slug",
      options: { source: "name", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "profileType",
      title: "Profile type",
      group: "basics",
      type: "string",
      description: "Who this profile is about \u2014 one of the artists, or the duo together.",
      options: {
        list: [
          { title: "Andre", value: "andre" },
          { title: "Renee", value: "renee" },
          { title: "Duo", value: "duo" },
        ],
        layout: "radio",
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "role",
      title: "Role",
      group: "basics",
      type: "string",
      description: "Short credit line under the name, e.g. \"Vocals, guitar\".",
    }),
    defineField({
      name: "shortBiography",
      title: "Short biography",
      group: "bio",
      type: "text",
      rows: 3,
      description: "One or two sentences used in previews and on the home page.",
    }),
    defineField({
      name: "fullBiography",
      title: "Full biography",
      group: "bio",
      type: "array",
      of: [{ type: "text" }],
      description: "The full biography on the Our Story page. Click \"Add item\" for each new paragraph.",
    }),
    defineField({
      name: "portrait",
      title: "Portrait",
      group: "basics",
      description: "A portrait photo. Portrait (4:5) shape works best. Drag the circle to keep the face in frame when cropped.",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "portraitAlt",
      title: "Portrait alt text",
      group: "basics",
      description: "A short description of the photo for screen readers, e.g. \"Renee Beeka singing into a vintage microphone\".",
      type: "string",
      hidden: ({ parent }) => !parent?.portrait,
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { portrait?: unknown } | undefined;
          if (parent?.portrait && !value) return "Alt text is required when a portrait is set.";
          return true;
        }),
    }),
    defineField({
      name: "featuredQuote",
      title: "Featured quote",
      group: "bio",
      description: "A short quote from this person. Once at least two artists have a quote, the quote from the first artist (by display order) appears on the home page.",
      type: "object",
      fields: [
        defineField({ name: "text", title: "Quote text", type: "text", rows: 2 }),
        defineField({ name: "attribution", title: "Attribution", type: "string" }),
        defineField({ name: "verification", title: "Verification", type: "verification" }),
      ],
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      group: "basics",
      description: "Sets the order on the Our Story page. Lower numbers come first (1, 2, 3\u2026).",
      type: "number",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      group: "advanced",
      type: "verification",
      description: "Leave as \"Unverified\" until the artists confirm these facts. Unverified items show a small \"unconfirmed\" note on the site.",
    }),
  ],
  orderings: [
    {
      title: "Display order",
      name: "displayOrderAsc",
      by: [{ field: "displayOrder", direction: "asc" }],
    },
  ],
  preview: {
    select: { title: "name", subtitle: "role", media: "portrait" },
  },
});
