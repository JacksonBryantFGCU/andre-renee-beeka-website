import { defineField, defineType } from "sanity";

export const artistProfile = defineType({
  name: "artistProfile",
  title: "Artist Profile",
  type: "document",
  fields: [
    defineField({
      name: "name",
      title: "Name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: { source: "name", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "profileType",
      title: "Profile type",
      type: "string",
      description: "Which subject this profile describes.",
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
      type: "string",
      description: "Short credit line, e.g. \"Keys, production\".",
    }),
    defineField({
      name: "shortBiography",
      title: "Short biography",
      type: "text",
      rows: 3,
      description: "Used in compact listings and previews.",
    }),
    defineField({
      name: "fullBiography",
      title: "Full biography",
      type: "array",
      of: [{ type: "text" }],
      description: "One array entry per paragraph.",
    }),
    defineField({
      name: "portrait",
      title: "Portrait",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "portraitAlt",
      title: "Portrait alt text",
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
      type: "number",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
      description: "Biography and quotes must be confirmed by the artists before publication.",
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
