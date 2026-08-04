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
      name: "eraLabel",
      title: "Era label",
      type: "string",
      description: "E.g. \"Placeholder era\" or a decade.",
    }),
    defineField({
      name: "startYear",
      title: "Start year",
      type: "number",
      validation: (rule) => rule.integer(),
    }),
    defineField({
      name: "endYear",
      title: "End year",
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
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "image",
      title: "Image",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "imageAlt",
      title: "Image alt text",
      type: "string",
      hidden: ({ parent }) => !parent?.image,
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      type: "number",
    }),
    defineField({
      name: "featured",
      title: "Featured",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "verification",
      title: "Verification",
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
