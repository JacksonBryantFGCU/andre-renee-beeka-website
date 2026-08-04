import { defineField, defineType } from "sanity";

export const galleryImage = defineType({
  name: "galleryImage",
  title: "Gallery Image",
  type: "document",
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: { source: "title", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "image",
      title: "Image",
      type: "image",
      options: { hotspot: true },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "altText",
      title: "Alt text",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "caption",
      title: "Caption",
      type: "string",
    }),
    defineField({
      name: "photographer",
      title: "Photographer",
      type: "string",
    }),
    defineField({
      name: "credit",
      title: "Credit line",
      type: "string",
    }),
    defineField({
      name: "category",
      title: "Category",
      type: "string",
      options: {
        list: [
          { title: "Performance", value: "performance" },
          { title: "Studio", value: "studio" },
          { title: "Archive", value: "archive" },
          { title: "Portraits", value: "portraits" },
          { title: "Behind the Scenes", value: "behindTheScenes" },
          { title: "Community", value: "community" },
          { title: "Album Artwork", value: "albumArtwork" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "aspectRatio",
      title: "Aspect ratio",
      type: "string",
      options: {
        list: [
          { title: "4:5", value: "4:5" },
          { title: "3:2", value: "3:2" },
          { title: "4:3", value: "4:3" },
          { title: "16:9", value: "16:9" },
          { title: "1:1", value: "1:1" },
        ],
      },
      initialValue: "4:5",
    }),
    defineField({
      name: "treatment",
      title: "Treatment",
      type: "string",
      options: {
        list: [
          { title: "Natural", value: "natural" },
          { title: "Black and white", value: "blackAndWhite" },
          { title: "Blue", value: "blue" },
          { title: "Cool stage light", value: "coolStageLight" },
          { title: "Archival", value: "archival" },
        ],
      },
      initialValue: "natural",
    }),
    defineField({
      name: "featured",
      title: "Featured",
      type: "boolean",
      initialValue: false,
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
    }),
  ],
  orderings: [
    { title: "Display order", name: "displayOrderAsc", by: [{ field: "displayOrder", direction: "asc" }] },
    { title: "Category", name: "categoryAsc", by: [{ field: "category", direction: "asc" }] },
  ],
  preview: {
    select: { title: "title", subtitle: "category", media: "image" },
  },
});
