import { defineField, defineType } from "sanity";

/**
 * "Across the Years" entries. These name real public figures and default to
 * `unconfirmed`. The relationship type must never silently render as
 * confirmed — the frontend normalizer keeps unconfirmed labelling visible.
 */
export const collaboration = defineType({
  name: "collaboration",
  title: "Collaboration",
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
      description: "The person, band or venue, e.g. \"B.B. King\" or \"The Bitter End\".",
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
      description: "The year it began. Used to place the entry on the timeline.",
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
      description: "One or two sentences about the connection, shown on the Across the Years page.",
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "image",
      title: "Image",
      group: "basics",
      description: "Optional photo for this entry.",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "imageAlt",
      title: "Image alt text",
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
      description: "Turn on to show this entry in the Across the Years preview on the home page (up to 6 are shown).",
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
