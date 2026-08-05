import { defineField, defineType } from "sanity";

const PLATFORMS = [
  { title: "Instagram", value: "instagram" },
  { title: "Facebook", value: "facebook" },
  { title: "YouTube", value: "youtube" },
  { title: "TikTok", value: "tiktok" },
  { title: "Spotify", value: "spotify" },
  { title: "Bandcamp", value: "bandcamp" },
  { title: "Other", value: "other" },
];

export const socialLink = defineType({
  name: "socialLink",
  title: "Social link",
  type: "object",
  fields: [
    defineField({
      name: "platform",
      title: "Platform",
      type: "string",
      options: { list: PLATFORMS },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "label",
      title: "Label",
      type: "string",
      description: "Display label, e.g. \"Instagram\". Defaults to the platform name if left blank.",
    }),
    defineField({
      name: "url",
      title: "URL",
      type: "url",
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      type: "number",
    }),
  ],
  preview: {
    select: { title: "label", subtitle: "platform", url: "url" },
    prepare({ title, subtitle, url }) {
      return { title: title || subtitle, subtitle: url };
    },
  },
});
