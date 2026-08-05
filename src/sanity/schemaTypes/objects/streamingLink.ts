import { defineField, defineType } from "sanity";

const PLATFORMS = [
  { title: "Spotify", value: "spotify" },
  { title: "Apple Music", value: "appleMusic" },
  { title: "Bandcamp", value: "bandcamp" },
  { title: "YouTube Music", value: "youtubeMusic" },
  { title: "Amazon Music", value: "amazonMusic" },
  { title: "SoundCloud", value: "soundcloud" },
  { title: "Other", value: "other" },
];

export const streamingLink = defineType({
  name: "streamingLink",
  title: "Streaming link",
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
      description: "Display label. Defaults to the platform name if left blank.",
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
