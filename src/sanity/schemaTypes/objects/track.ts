import { defineField, defineType } from "sanity";

export const track = defineType({
  name: "track",
  title: "Track",
  type: "object",
  fields: [
    defineField({
      name: "id",
      title: "ID",
      type: "string",
      description: "Stable machine identifier, e.g. \"t01\".",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "trackNumber",
      title: "Track number",
      type: "number",
      validation: (rule) => rule.required().integer().positive(),
    }),
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "duration",
      title: "Duration",
      type: "string",
      description: "Display duration, e.g. \"4:12\".",
      validation: (rule) =>
        rule.regex(/^\d{1,2}:\d{2}$/, { name: "m:ss" }).warning("Expected a duration like 4:12."),
    }),
    defineField({
      name: "previewEnabled",
      title: "Preview enabled",
      type: "boolean",
      description: "Whether this track is intended to carry a preview clip.",
      initialValue: false,
    }),
    defineField({
      name: "previewFile",
      title: "Preview audio file",
      type: "file",
      description: "Preferred preview source. Small clips only — see the Sanity video/audio asset guidance for anything larger.",
      options: { accept: "audio/*" },
      hidden: ({ parent }) => !parent?.previewEnabled,
    }),
    defineField({
      name: "previewExternalUrl",
      title: "Preview external URL",
      type: "url",
      description: "Alternative to an uploaded file, e.g. a hosted audio URL.",
      hidden: ({ parent }) => !parent?.previewEnabled,
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
    }),
  ],
  validation: (rule) =>
    rule.custom((value) => {
      if (!value?.previewEnabled) return true;
      if (!value.previewFile && !value.previewExternalUrl) {
        return "Preview is enabled but no preview file or external URL is set yet — fine for a prototype, but required before this preview can play.";
      }
      return true;
    }).warning(),
  preview: {
    select: { title: "title", trackNumber: "trackNumber", duration: "duration" },
    prepare({ title, trackNumber, duration }) {
      return {
        title: `${trackNumber ? String(trackNumber).padStart(2, "0") + ". " : ""}${title}`,
        subtitle: duration,
      };
    },
  },
});
