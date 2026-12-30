import { defineField, defineType } from "sanity";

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
      name: "article",
      title: "Article",
      group: "basics",
      description: "The article about Beeka and this artist. Leave an empty line between paragraphs.",
      type: "text",
      rows: 14,
    }),
    defineField({
      name: "articleUrl",
      title: "Article link",
      group: "basics",
      description: "Optional. If the article is on another website, paste its address here.",
      type: "url",
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "image",
      title: "Photo",
      group: "basics",
      description: "A photo of Andre or Renee with this artist.",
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
