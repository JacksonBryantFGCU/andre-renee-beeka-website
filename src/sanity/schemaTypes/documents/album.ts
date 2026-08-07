import { defineField, defineType } from "sanity";

export const album = defineType({
  name: "album",
  title: "Album",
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
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { coverImage?: unknown } | undefined;
          if (parent?.coverImage && !value) return "Alt text is required when a cover image is set.";
          return true;
        }),
    }),
    defineField({
      name: "releaseDate",
      title: "Release date",
      type: "date",
    }),
    defineField({
      name: "releaseYear",
      title: "Release year",
      type: "number",
      description: "Used for sorting and display when a full release date isn't set.",
      validation: (rule) => rule.integer(),
    }),
    defineField({
      name: "shortDescription",
      title: "Short description",
      type: "text",
      rows: 2,
      description: "Used on catalogue cards and previews.",
    }),
    defineField({
      name: "fullDescription",
      title: "Full description",
      type: "text",
      rows: 4,
      description: "Used on the album detail page.",
    }),
    defineField({
      name: "formats",
      title: "Formats",
      type: "array",
      of: [{ type: "albumFormat" }],
    }),
    defineField({
      name: "availability",
      title: "Availability",
      type: "string",
      options: {
        list: [
          { title: "Available", value: "available" },
          { title: "Sold out", value: "soldOut" },
          { title: "Coming soon", value: "comingSoon" },
          { title: "Unavailable", value: "unavailable" },
        ],
      },
      initialValue: "available",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "featured",
      title: "Featured",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "tracks",
      title: "Tracks",
      type: "array",
      of: [{ type: "track" }],
      description:
        "Each track's ID is its permanent identity — the featured preview links to it, and an individual-track purchase is recorded against it. IDs must be unique within the album.",
      // A duplicate ID makes purchase mapping ambiguous, so the server-side
      // readiness resolver refuses to sell ANY track on the album until it is
      // fixed. Catching it here is what stops that from being a mystery.
      validation: (rule) =>
        rule.custom((value: Array<{ id?: string }> | undefined) => {
          if (!Array.isArray(value)) return true;

          const seen = new Set<string>();
          const duplicates = new Set<string>();
          for (const track of value) {
            if (!track?.id) continue;
            if (seen.has(track.id)) duplicates.add(track.id);
            seen.add(track.id);
          }

          if (duplicates.size === 0) return true;
          return `Duplicate track ID(s): ${[...duplicates].join(", ")}. Individual-track sales stay unavailable for this whole album until every ID is unique.`;
        }),
    }),
    defineField({
      name: "featuredPreviewTrackId",
      title: "Featured preview track ID",
      type: "string",
      description:
        "Optional. The track ID (e.g. \"t01\") whose preview loads first in the album player on the home page. Leave empty to use the lowest-numbered track that has a playable preview.",
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!value) return true;

          const tracks = (context.document?.tracks as Array<{ id?: string; previewEnabled?: boolean }> | undefined) ?? [];
          const match = tracks.find((t) => t.id === value);

          if (!match) return `No track on this album has the ID "${value}".`;
          if (!match.previewEnabled) {
            return `Track "${value}" does not have its preview enabled, so the player will fall back to another track.`;
          }
          return true;
        }).warning(),
    }),
    defineField({
      name: "credits",
      title: "Credits",
      type: "array",
      of: [{ type: "albumCredits" }],
      description: "Repeated credit entries — add one per role.",
    }),
    defineField({
      name: "linerNotes",
      title: "Liner notes",
      type: "array",
      of: [{ type: "text" }],
      description: "One array entry per paragraph.",
    }),
    defineField({
      name: "recordingNotes",
      title: "Recording notes",
      type: "text",
      rows: 3,
      description: "Additional notes about how the record was made.",
    }),
    defineField({
      name: "purchase",
      title: "Purchase links",
      type: "array",
      of: [{ type: "purchaseLink" }],
    }),
    defineField({
      name: "streamingLinks",
      title: "Streaming links",
      type: "array",
      of: [{ type: "streamingLink" }],
    }),
    defineField({
      name: "donationCommitment",
      title: "Donation commitment",
      type: "donationCommitment",
    }),
    defineField({
      name: "relatedAlbums",
      title: "Related albums",
      type: "array",
      of: [{ type: "reference", to: [{ type: "album" }] }],
      description: "Optional editorial curation. Falls back to catalogue order when empty.",
      validation: (rule) =>
        rule.custom((refs, context) => {
          if (!Array.isArray(refs)) return true;
          const selfId = (context.document?._id as string | undefined)?.replace(/^drafts\./, "");
          const hasSelf = (refs as Array<{ _ref?: string }>).some((r) => r._ref === selfId);
          return hasSelf ? "An album cannot be related to itself." : true;
        }),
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
      description: "Album facts (credits, pricing, dates) must be confirmed by the artists before publication.",
    }),
  ],
  orderings: [
    { title: "Release date, newest", name: "releaseDateDesc", by: [{ field: "releaseDate", direction: "desc" }] },
    { title: "Title", name: "titleAsc", by: [{ field: "title", direction: "asc" }] },
    { title: "Featured first", name: "featuredDesc", by: [{ field: "featured", direction: "desc" }, { field: "releaseDate", direction: "desc" }] },
  ],
  preview: {
    select: { title: "title", subtitle: "availability", media: "coverImage" },
  },
});
