import { defineArrayMember, defineField, defineType } from "sanity";

export const album = defineType({
  name: "album",
  title: "Album",
  type: "document",
  groups: [
    { name: "basics", title: "Basics" },
    { name: "story", title: "Words & credits" },
    { name: "music", title: "Tracks & formats" },
    { name: "links", title: "Buy & stream" },
    { name: "advanced", title: "Advanced" },
  ],
  fields: [
    defineField({
      name: "title",
      title: "Title",
      group: "basics",
      description: "The album name exactly as it should appear on the site, e.g. \"Cafe Beeka\".",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      group: "basics",
      description: "The web address for this album (beeka.com/albums/your-slug). Click \"Generate\" to make it from the title. Avoid changing it after the album is live \u2014 old links would stop working.",
      type: "slug",
      options: { source: "title", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "coverImage",
      title: "Cover image",
      group: "basics",
      description: "The album artwork. Square or 4:5 portrait works best. Drag the circle to choose which part stays visible when the image is cropped.",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "coverAlt",
      title: "Cover image alt text",
      group: "basics",
      description: "A short description of the artwork for screen readers and search engines, e.g. \"Black-and-white photo of a woman sitting on a silver convertible\".",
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
      group: "basics",
      description: "The day the album came out. Leave empty if you only know the year.",
      type: "date",
    }),
    defineField({
      name: "releaseYear",
      title: "Release year",
      group: "basics",
      type: "number",
      description: "Used when there's no full release date. Shown next to the title and used to sort the Music page.",
      validation: (rule) => rule.integer(),
    }),
    defineField({
      name: "shortDescription",
      title: "Short description",
      group: "basics",
      type: "text",
      rows: 2,
      description: "One or two sentences shown on album cards on the Music page. Also used on the album page and in the home page Featured Release section when Full description is empty.",
    }),
    defineField({
      name: "fullDescription",
      title: "Full description",
      group: "story",
      type: "text",
      rows: 4,
      description: "The longer description at the top of the album's own page. Also shown under the title in the home page Featured Release section.",
    }),
    defineField({
      name: "formats",
      title: "Formats",
      group: "music",
      description: "The versions for sale (Vinyl, CD, Digital), each with its own price. Turn a format off to hide it without deleting it.",
      type: "array",
      of: [{ type: "albumFormat" }],
    }),
    defineField({
      name: "availability",
      title: "Availability",
      group: "basics",
      description: "Controls the badge and buttons on the album page: Available, Sold out, Coming soon, or Unavailable.",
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
      group: "basics",
      description: "Turn on to show this album in the \"Featured Release\" section on the home page. Only one album should be featured at a time \u2014 if several are, the newest release wins.",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "tracks",
      title: "Tracks",
      group: "music",
      type: "array",
      of: [{ type: "track" }],
      description:
        "Add one item per song, in order. Give each song a short ID like t01, t02, t03 — every ID must be different, and don't change an ID once the album is on sale (purchases are recorded against it).",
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
      group: "music",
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
      group: "story",
      type: "array",
      of: [{ type: "albumCredits" }],
      description: "Who played or worked on the album. Add one entry per role (e.g. \"Guitar\" \u2192 \"Andre Beeka\").",
    }),
    defineField({
      name: "contributors",
      title: "Contributors",
      group: "story",
      type: "array",
      description:
        "Everyone who contributed to this album. Shown on the back of the cover on the home page, when visitors click to flip it. Drag to reorder.",
      of: [
        defineArrayMember({
          type: "object",
          name: "contributor",
          fields: [
            defineField({ name: "name", title: "Name", type: "string", validation: (rule) => rule.required() }),
            defineField({ name: "role", title: "Role", type: "string", description: "Optional, e.g. \"Drums\"." }),
          ],
          preview: { select: { title: "name", subtitle: "role" } },
        }),
      ],
    }),
    defineField({
      name: "linerNotes",
      title: "Liner notes",
      group: "story",
      type: "array",
      of: [{ type: "text" }],
      description: "Liner notes shown on the album page. Click \"Add item\" for each new paragraph.",
    }),
    defineField({
      name: "recordingNotes",
      title: "Recording notes",
      group: "story",
      type: "text",
      rows: 3,
      description: "A short note about how the record was made (studio, dates, players).",
    }),
    defineField({
      name: "purchase",
      title: "Purchase links",
      group: "links",
      description: "Where people can buy the album outside this site. The first enabled \"external\" link powers the Buy Album button.",
      type: "array",
      of: [{ type: "purchaseLink" }],
    }),
    defineField({
      name: "streamingLinks",
      title: "Streaming links",
      group: "links",
      description: "Spotify, Apple Music, Bandcamp, etc. Each becomes a button on the album page.",
      type: "array",
      of: [{ type: "streamingLink" }],
    }),
    defineField({
      name: "donationCommitment",
      title: "Donation commitment",
      group: "links",
      description: "If part of the album's sales goes to a cause, describe it here. Shown as the \"Music with purpose\" box.",
      type: "donationCommitment",
    }),
    defineField({
      name: "relatedAlbums",
      title: "Related albums",
      group: "links",
      type: "array",
      of: [{ type: "reference", to: [{ type: "album" }] }],
      description: "Optional. Albums to suggest at the bottom of this album's page. Leave empty to show the others automatically.",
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
      group: "advanced",
      description: "Optional. Override the title and description that Google and social-media previews show. Leave empty to use the album's own title and short description.",
      type: "seo",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      group: "advanced",
      type: "verification",
      description: "Leave as \"Unverified\" until the artists confirm these facts. Unverified items show a small \"unconfirmed\" note on the site.",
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
