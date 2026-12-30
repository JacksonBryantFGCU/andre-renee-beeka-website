import { defineArrayMember, defineField, defineType } from "sanity";

/**
 * Musicians on the Artists page. These name real public figures and default to
 * `unconfirmed`. The relationship type must never silently render as
 * confirmed — the frontend normalizer keeps unconfirmed labelling visible.
 */
export const collaboration = defineType({
  name: "collaboration",
  title: "Artist",
  type: "document",
  groups: [
    { name: "basics", title: "Basics" },
    { name: "story", title: "Bio & articles" },
    { name: "advanced", title: "Advanced" },
  ],
  fields: [
    defineField({
      name: "name",
      title: "Name",
      group: "basics",
      description: "The musician or band, e.g. \"B.B. King\".",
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
      name: "eraLabel",
      title: "Era label",
      group: "basics",
      type: "string",
      description: "A short label for the period, e.g. \"Late 1980s\" or \"The New York years\".",
    }),
    defineField({
      name: "startYear",
      title: "Start year",
      group: "basics",
      description: "The year it began. Shown if the era label is empty.",
      type: "number",
      validation: (rule) => rule.integer(),
    }),
    defineField({
      name: "endYear",
      title: "End year",
      group: "basics",
      description: "Optional. Leave empty if it was a single year or is still ongoing.",
      type: "number",
      validation: (rule) =>
        rule.integer().custom((endYear, context) => {
          const parent = context.parent as { startYear?: number } | undefined;
          if (endYear && parent?.startYear && endYear < parent.startYear) {
            return "End year should be after the start year.";
          }
          return true;
        }),
    }),
    defineField({
      name: "relationshipType",
      title: "Relationship type",
      group: "basics",
      description: "How they were connected. Choose \"Unconfirmed\" until the artists have confirmed it \u2014 the site then marks it as unconfirmed.",
      type: "string",
      options: {
        list: [
          { title: "Unconfirmed", value: "unconfirmed" },
          { title: "Performed with", value: "performedWith" },
          { title: "Recorded with", value: "recordedWith" },
          { title: "Toured with", value: "touredWith" },
          { title: "Shared the bill with", value: "sharedBill" },
          { title: "Collaborated with", value: "collaboratedWith" },
          { title: "Other", value: "other" },
        ],
      },
      initialValue: "unconfirmed",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "relationshipDescription",
      title: "Relationship description",
      group: "basics",
      description: "One or two sentences about the connection, shown under the name on the Artists page.",
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "bio",
      title: "Bio",
      group: "story",
      description: "Text about this artist, shown under their name. Leave an empty line between paragraphs.",
      type: "text",
      rows: 10,
    }),
    defineField({
      name: "articleLinks",
      title: "Article links",
      group: "story",
      description: "Links to articles on other websites. Add as many as you like and drag to reorder.",
      type: "array",
      of: [
        defineArrayMember({
          type: "object",
          name: "articleLink",
          fields: [
            defineField({
              name: "title",
              title: "Title",
              type: "string",
              description: "What visitors click, e.g. the headline. If empty, the site shows \"Read the full article\".",
            }),
            defineField({
              name: "url",
              title: "Web address",
              type: "url",
              validation: (rule) => rule.required().uri({ scheme: ["http", "https"] }),
            }),
          ],
          preview: { select: { title: "title", subtitle: "url" } },
        }),
      ],
    }),
    defineField({
      name: "article",
      title: "Full article",
      group: "story",
      description:
        "Optional. An article to publish on this site. It opens when visitors click \"Read the article\". Leave an empty line between paragraphs.",
      type: "text",
      rows: 14,
    }),
    // Replaced by `articleLinks`. Still shown, and still read by the site, for
    // an entry that already has one.
    defineField({
      name: "articleUrl",
      title: "Article link (old field)",
      group: "story",
      type: "url",
      hidden: ({ value }) => !value,
    }),
    defineField({
      name: "image",
      title: "Photo",
      group: "basics",
      description: "The photo shown beside this artist.",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "imageAlt",
      title: "Describe the photo",
      group: "basics",
      description: "A short description of the photo for screen readers.",
      type: "string",
      hidden: ({ parent }) => !parent?.image,
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      group: "basics",
      description: "Sets the order on the page. Lower numbers come first (1, 2, 3\u2026).",
      type: "number",
    }),
    defineField({
      name: "featured",
      title: "Featured",
      group: "basics",
      hidden: true,
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "verification",
      title: "Verification",
      group: "advanced",
      type: "verification",
      description:
        "The artists must confirm the exact relationship, dates, and any restrictions before publication. Nothing here implies endorsement.",
    }),
  ],
  orderings: [
    { title: "Display order", name: "displayOrderAsc", by: [{ field: "displayOrder", direction: "asc" }] },
    { title: "Start year, newest", name: "startYearDesc", by: [{ field: "startYear", direction: "desc" }] },
  ],
  preview: {
    select: { title: "name", subtitle: "relationshipType", media: "image" },
  },
});
