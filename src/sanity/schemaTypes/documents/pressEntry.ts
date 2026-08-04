import { defineField, defineType } from "sanity";

export const pressEntry = defineType({
  name: "pressEntry",
  title: "Press & Story",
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
      name: "entryType",
      title: "Entry type",
      type: "string",
      options: {
        list: [
          { title: "Story", value: "story" },
          { title: "Press", value: "press" },
          { title: "Interview", value: "interview" },
          { title: "Review", value: "review" },
          { title: "News", value: "news" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "excerpt",
      title: "Excerpt",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "coverImage",
      title: "Cover image",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "coverAlt",
      title: "Cover image alt text",
      type: "string",
      hidden: ({ parent }) => !parent?.coverImage,
    }),
    defineField({
      name: "publicationName",
      title: "Publication name",
      type: "string",
      description: "For externally authored entries — the outside publication's name.",
    }),
    defineField({
      name: "authorName",
      title: "Author name",
      type: "string",
      description: "For internally authored stories — byline.",
    }),
    defineField({
      name: "publishedAt",
      title: "Published at",
      type: "datetime",
    }),
    defineField({
      name: "externalUrl",
      title: "External URL",
      type: "url",
      description: "Link to the original piece. Do not copy external article content into this document.",
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "body",
      title: "Body",
      type: "array",
      of: [{ type: "block" }],
      description: "Internally authored content only. Not required for external entries.",
    }),
    defineField({
      name: "featured",
      title: "Featured",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "relatedAlbum",
      title: "Related album",
      type: "reference",
      to: [{ type: "album" }],
    }),
    defineField({
      name: "seo",
      title: "SEO",
      type: "seo",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
    }),
  ],
  orderings: [
    { title: "Newest", name: "publishedAtDesc", by: [{ field: "publishedAt", direction: "desc" }] },
    { title: "Type", name: "entryTypeAsc", by: [{ field: "entryType", direction: "asc" }] },
    { title: "Featured first", name: "featuredDesc", by: [{ field: "featured", direction: "desc" }, { field: "publishedAt", direction: "desc" }] },
  ],
  preview: {
    select: { title: "title", subtitle: "entryType", media: "coverImage" },
  },
});
