import { defineField, defineType } from "sanity";

/**
 * A single album track, plus its optional **public promotional preview clip**.
 *
 * Preview clips are public marketing assets: short, approved excerpts hosted on
 * the Sanity asset CDN and playable by anyone. They are NOT the product. The
 * paid full-album package stays in the private Cloudflare R2 bucket and is only
 * ever released through a verified Stripe Checkout Session — see the album
 * format's commerce fields and README "Public previews vs. paid downloads".
 * Never upload a full song or a full-album archive here.
 */

/** Extensions we recommend for public preview delivery. */
const RECOMMENDED_EXTENSIONS = ["mp3", "m4a"];
/** Extensions a browser can play, but which we would rather editors avoided. */
const TOLERATED_EXTENSIONS = ["aac", "mp4", "ogg", "oga", "webm"];

type FileValue = { asset?: { _ref?: string } | null } | null | undefined;

/**
 * Sanity file asset IDs end in the original extension (`file-<sha1>-mp3`), so
 * the format can be checked from the reference alone — synchronously, with no
 * asset document fetch. Sanity does not expose byte size or duration to a
 * field-level rule, so this schema deliberately makes **no** size or duration
 * claim; see the diagnostic (`pnpm audio:diagnose`) for what is actually known.
 */
function extensionOfFile(file: FileValue): string | null {
  const ref = file?.asset?._ref;
  if (typeof ref !== "string") return null;
  const parts = ref.split("-");
  const last = parts[parts.length - 1];
  return last && last !== ref ? last.toLowerCase() : null;
}

export const track = defineType({
  name: "track",
  title: "Track",
  type: "object",
  groups: [
    { name: "details", title: "Track", default: true },
    { name: "preview", title: "Preview clip" },
  ],
  fields: [
    defineField({
      name: "id",
      title: "ID",
      type: "string",
      group: "details",
      description: "Stable machine identifier, e.g. \"t01\". Used to link the album's featured preview to this track.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "trackNumber",
      title: "Track number",
      type: "number",
      group: "details",
      validation: (rule) => rule.required().integer().positive(),
    }),
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      group: "details",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "duration",
      title: "Duration",
      type: "string",
      group: "details",
      description: "Display duration of the full track, e.g. \"4:12\".",
      validation: (rule) =>
        rule.regex(/^\d{1,2}:\d{2}$/, { name: "m:ss" }).warning("Expected a duration like 4:12."),
    }),
    defineField({
      name: "previewEnabled",
      title: "Preview enabled",
      type: "boolean",
      group: "preview",
      description:
        "Turn on to publish a short promotional clip for this track. This alone does not make the track playable — a preview file or external URL must also be set. Tracks without previews are fine and never block publishing.",
      initialValue: false,
    }),
    defineField({
      name: "previewFile",
      title: "Preview audio file",
      type: "file",
      group: "preview",
      description:
        "Preferred source. Upload a short APPROVED EXCERPT only — 30–90 seconds, MP3, 192–256 kbps, normalized, no long silence. Never upload a full song or the paid album package; the paid download lives in private R2, not here.",
      options: { accept: "audio/mpeg,audio/mp4,audio/aac,.mp3,.m4a" },
      hidden: ({ parent }) => !parent?.previewEnabled,
      validation: (rule) =>
        rule.custom((value: FileValue) => {
          if (!value) return true;
          if (!value.asset?._ref) {
            return "This preview file has no uploaded asset — finish the upload or clear the field.";
          }
          const extension = extensionOfFile(value);
          if (!extension) return true;
          if (RECOMMENDED_EXTENSIONS.includes(extension)) return true;
          if (TOLERATED_EXTENSIONS.includes(extension)) {
            return `".${extension}" plays in most browsers but MP3 is the safest public preview format.`;
          }
          return `".${extension}" is not a public preview format — upload an MP3 excerpt instead. (Lossless masters such as WAV or FLAC belong in the private paid package, not here.)`;
        }).warning(),
    }),
    defineField({
      name: "previewExternalUrl",
      title: "Preview external URL",
      type: "url",
      group: "preview",
      description:
        "Alternative to an uploaded file: a public https URL for the clip. Use one source or the other, not both. Never paste a paid-download or presigned URL here.",
      hidden: ({ parent }) => !parent?.previewEnabled,
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "previewLabel",
      title: "Preview label",
      type: "string",
      group: "preview",
      description: "Optional note about which part of the song the clip is, e.g. \"Opening verse\". Shown to listeners.",
      hidden: ({ parent }) => !parent?.previewEnabled,
      validation: (rule) => rule.max(60),
    }),
    defineField({
      name: "previewApproxSeconds",
      title: "Approximate preview length (seconds)",
      type: "number",
      group: "preview",
      description:
        "Optional. Editorial estimate only — the player always uses the real duration reported by the browser. Studio cannot read audio duration from an uploaded file, so this is never verified automatically.",
      hidden: ({ parent }) => !parent?.previewEnabled,
      validation: (rule) =>
        rule
          .positive()
          .max(180)
          .warning("Previews should be short promotional excerpts — 30 to 90 seconds is the recommended range."),
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
      group: "details",
      description:
        "Confirms the track facts and that any preview clip is an approved, cleared excerpt.",
    }),
  ],
  validation: (rule) =>
    rule.custom((value) => {
      if (!value) return true;

      const hasFile = Boolean((value.previewFile as FileValue)?.asset?._ref);
      const hasUrl = Boolean(value.previewExternalUrl);

      if (!value.previewEnabled) {
        if (hasFile || hasUrl) {
          return "A preview source is set but \"Preview enabled\" is off, so it will not be published.";
        }
        return true;
      }

      if (!hasFile && !hasUrl) {
        return "Preview is enabled but no preview file or external URL is set yet — fine for a prototype, but this track will render as \"preview unavailable\" until one is supplied.";
      }

      if (hasFile && hasUrl) {
        return "Both a preview file and an external URL are set. The uploaded file will be used; remove the other so the intended source is unambiguous.";
      }

      return true;
    }).warning(),
  preview: {
    select: {
      title: "title",
      trackNumber: "trackNumber",
      duration: "duration",
      previewEnabled: "previewEnabled",
      previewFile: "previewFile.asset._ref",
      previewExternalUrl: "previewExternalUrl",
    },
    prepare({ title, trackNumber, duration, previewEnabled, previewFile, previewExternalUrl }) {
      const hasSource = Boolean(previewFile || previewExternalUrl);
      const previewNote = !previewEnabled
        ? "no preview"
        : hasSource
          ? "preview ready"
          : "preview enabled, no source";

      return {
        title: `${trackNumber ? String(trackNumber).padStart(2, "0") + ". " : ""}${title}`,
        subtitle: [duration, previewNote].filter(Boolean).join(" · "),
      };
    },
  },
});
