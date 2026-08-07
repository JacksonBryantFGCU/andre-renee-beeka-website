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
 * The two paid single-track formats, and the filename extension each one
 * must use. Deliberately narrow: V1 delivers exactly one audio file per
 * purchasable track. Kept in sync with `SUPPORTED_PAID_TRACK_AUDIO_TYPES` in
 * `src/commerce/track-validation.ts`, which is what the server actually
 * enforces — this copy exists so Studio can validate without importing
 * application code.
 */
const PAID_AUDIO_EXTENSIONS: Record<string, string> = {
  "audio/flac": ".flac",
  "audio/mpeg": ".mp3",
};

/** The sibling commerce fields a field-level rule reads off the track object. */
type TrackCommerceParent = {
  individualSaleEnabled?: boolean;
  downloadEnabled?: boolean;
  contentType?: string;
  r2ObjectKey?: string;
};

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
    { name: "commerce", title: "Individual sale" },
  ],
  fields: [
    defineField({
      name: "id",
      title: "ID",
      type: "string",
      group: "details",
      description:
        "Stable machine identifier, e.g. \"t01\" or \"first-track\". This is the track's permanent identity: it links the album's featured preview, and — once individual sales are configured below — it is what a purchase is recorded against. Changing it breaks those links; reordering, retitling, or replacing the preview does not. Must be unique within the album.",
      validation: (rule) =>
        rule
          .required()
          .regex(/^[a-z0-9][a-z0-9-]{0,63}$/, { name: "lowercase letters, numbers, hyphens" }),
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
    // -- Individual-track commerce (Phase 11A foundation) -----------------
    // The hybrid model: the FULL ALBUM is sold as one Stripe Price and
    // delivered as one private R2 ZIP (artwork, liner notes, credits, and
    // both FLAC and MP3 versions live in that ZIP, and only there). An
    // INDIVIDUAL TRACK is sold as its own Stripe Price and delivered as the
    // single private full-quality audio object configured below — no ZIP is
    // built for it, and no artwork or extras are attached to it.
    //
    // No credentials, presigned URLs, or public URLs are ever stored here.
    defineField({
      name: "individualSaleEnabled",
      title: "Sell this track individually",
      type: "boolean",
      group: "commerce",
      description:
        "Whether this track can be bought on its own, in addition to the full album. Leaving this off is always fine — the album keeps selling as a whole and the fields below can stay empty.",
      initialValue: false,
    }),
    defineField({
      name: "stripePriceId",
      title: "Stripe Price ID",
      type: "string",
      group: "commerce",
      description:
        "From the Stripe Dashboard (Test mode → Product catalog → this track's product → Pricing). Looks like \"price_...\". This is the price Checkout will charge for this one track — a price supplied by the browser is never trusted.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (!value) return "A Stripe Price ID is required while this track is sold individually.";
          return /^price_[A-Za-z0-9]+$/.test(value)
            ? true
            : "Doesn't look like a Stripe Price ID (expected \"price_...\").";
        }),
    }),
    defineField({
      name: "stripeProductId",
      title: "Stripe Product ID (optional)",
      type: "string",
      group: "commerce",
      description:
        "Looks like \"prod_...\". Informational only — Checkout uses the Price ID above.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value) =>
          !value || /^prod_[A-Za-z0-9]+$/.test(value)
            ? true
            : "Doesn't look like a Stripe Product ID (expected \"prod_...\").",
        ),
    }),
    defineField({
      name: "unitAmount",
      title: "Expected unit amount (minor units)",
      type: "number",
      group: "commerce",
      description:
        "The single-track price in minor currency units (cents), e.g. 149 for $1.49. Shown to visitors and used to detect drift from the live Stripe Price — the amount charged always comes from Stripe.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (value === undefined || value === null) {
            return "An expected amount is required while this track is sold individually.";
          }
          return Number.isSafeInteger(value) && value > 0
            ? true
            : "Must be a whole, positive number of minor units (e.g. 149 for $1.49).";
        }),
    }),
    defineField({
      name: "currency",
      title: "Currency",
      type: "string",
      group: "commerce",
      description: "Must match the currency of the Stripe Price, and every other track on the album.",
      options: { list: [{ title: "USD", value: "usd" }], layout: "radio" },
      initialValue: "usd",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (!value) return "A currency is required while this track is sold individually.";
          return value.toLowerCase() === "usd" ? true : "Only USD is supported today.";
        }),
    }),
    defineField({
      name: "r2ObjectKey",
      title: "Private track audio object key",
      type: "string",
      group: "commerce",
      description:
        "This points to the full-quality private audio file for this track. It is not the public preview clip and it is not a ZIP package. Example: \"albums/the-long-room/tracks/01-first-track.flac\". A key in the private R2 bucket, never a public URL, read only on the server.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      // Two rules, deliberately: an unsafe or contradictory value is an
      // error, while a merely unfinished prototype setup is a warning.
      validation: (rule) => [
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (!value) {
            return parent.downloadEnabled
              ? "A private audio object key is required while download is enabled for this track."
              : true;
          }
          if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || value.startsWith("/")) {
            return "Must be a relative object key, not a URL or an absolute path.";
          }
          if (value.includes("\\")) return "Use forward slashes only.";
          if (value.split("/").some((segment) => segment === "." || segment === "..")) {
            return "Path traversal segments are not allowed.";
          }
          if (/\.zip$/i.test(value)) {
            return "This must be the single audio file for this track, not a ZIP — per-track ZIPs are never used.";
          }
          return true;
        }),
        rule
          .custom((value, context) => {
            const parent = context.parent as TrackCommerceParent | undefined;
            if (!parent?.individualSaleEnabled || parent.downloadEnabled || value) return true;
            return "Add the private audio object key before this track can be offered for sale.";
          })
          .warning(),
      ],
    }),
    defineField({
      name: "downloadFilename",
      title: "Download filename",
      type: "string",
      group: "commerce",
      description:
        "What the customer's browser saves this track as, e.g. \"01 - First Track.flac\". The extension must match the audio type below.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) => [
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (!value) {
            return parent.downloadEnabled
              ? "A download filename is required while download is enabled for this track."
              : true;
          }
          if (!/^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,254}$/.test(value)) {
            return "Use letters, numbers, spaces, dots, underscores, hyphens, or parentheses only, starting with a letter or number.";
          }
          const expected = parent.contentType ? PAID_AUDIO_EXTENSIONS[parent.contentType] : undefined;
          if (expected && !value.toLowerCase().endsWith(expected)) {
            return `The audio type above is ${parent.contentType}, so this filename must end in "${expected}".`;
          }
          if (!expected && !/\.(flac|mp3)$/i.test(value)) {
            return "Must end in \".flac\" or \".mp3\" — the two paid track formats.";
          }
          return true;
        }),
        rule
          .custom((value, context) => {
            const parent = context.parent as TrackCommerceParent | undefined;
            if (!parent?.individualSaleEnabled || parent.downloadEnabled || value) return true;
            return "Add the download filename before this track can be offered for sale.";
          })
          .warning(),
      ],
    }),
    defineField({
      name: "contentType",
      title: "Audio type",
      type: "string",
      group: "commerce",
      description:
        "The format of the private audio file. One paid file per track: choose lossless FLAC or 320 kbps MP3. (The full-album ZIP may still contain both.)",
      options: {
        list: [
          { title: "FLAC audio (.flac)", value: "audio/flac" },
          { title: "MP3 audio (.mp3)", value: "audio/mpeg" },
        ],
        layout: "radio",
      },
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) => [
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!parent?.individualSaleEnabled) return true;
          if (!value) {
            return parent.downloadEnabled
              ? "An audio type is required while download is enabled for this track."
              : true;
          }
          return value in PAID_AUDIO_EXTENSIONS
            ? true
            : "Only FLAC and MP3 are supported for paid single tracks.";
        }),
        rule
          .custom((value, context) => {
            const parent = context.parent as TrackCommerceParent | undefined;
            if (!parent?.individualSaleEnabled || parent.downloadEnabled || value) return true;
            return "Choose the audio type before this track can be offered for sale.";
          })
          .warning(),
      ],
    }),
    defineField({
      name: "approxFileSizeBytes",
      title: "Approximate file size (bytes)",
      type: "number",
      group: "commerce",
      description:
        "Optional, informational. Recorded from the uploaded object so the diagnostic can spot an obviously wrong file.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value) => {
          if (value === undefined || value === null) return true;
          return Number.isSafeInteger(value) && value > 0
            ? true
            : "Must be a whole, positive number of bytes, or left empty.";
        }),
    }),
    defineField({
      name: "downloadEnabled",
      title: "Download enabled",
      type: "boolean",
      group: "commerce",
      description:
        "Whether a download of the private audio object should be issued after a single-track purchase. Requires the three fields above.",
      initialValue: false,
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as TrackCommerceParent | undefined;
          if (!value) return true;
          if (!parent?.individualSaleEnabled) {
            return "Download is enabled but this track is not sold individually — turn one of them off.";
          }
          return parent.r2ObjectKey
            ? true
            : "Download is enabled but no private audio object key is set.";
        }),
    }),
    defineField({
      name: "commerceVerificationStatus",
      title: "Commerce verification status",
      type: "string",
      group: "commerce",
      description:
        "Whether the Stripe Price and the private audio object for this track have been checked and confirmed correct by a maintainer. Separate from the editorial \"Verification\" below.",
      options: {
        list: [
          { title: "Unverified — not yet checked", value: "unverified" },
          { title: "Verified — confirmed correct", value: "verified" },
        ],
        layout: "radio",
      },
      initialValue: "unverified",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
    }),
    defineField({
      name: "internalFulfillmentNote",
      title: "Internal fulfillment note",
      type: "text",
      rows: 2,
      group: "commerce",
      description: "Internal notes for whoever manages fulfillment. Never shown publicly.",
      hidden: ({ parent }) => !parent?.individualSaleEnabled,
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
      individualSaleEnabled: "individualSaleEnabled",
      stripePriceId: "stripePriceId",
      r2ObjectKey: "r2ObjectKey",
    },
    prepare({
      title,
      trackNumber,
      duration,
      previewEnabled,
      previewFile,
      previewExternalUrl,
      individualSaleEnabled,
      stripePriceId,
      r2ObjectKey,
    }) {
      const hasSource = Boolean(previewFile || previewExternalUrl);
      const previewNote = !previewEnabled
        ? "no preview"
        : hasSource
          ? "preview ready"
          : "preview enabled, no source";

      // Preview readiness and purchase readiness are independent — a track
      // can be playable and unsellable, or sellable and unplayable.
      const saleNote = !individualSaleEnabled
        ? null
        : stripePriceId && r2ObjectKey
          ? "single: configured"
          : "single: incomplete";

      return {
        title: `${trackNumber ? String(trackNumber).padStart(2, "0") + ". " : ""}${title}`,
        subtitle: [duration, previewNote, saleNote].filter(Boolean).join(" · "),
      };
    },
  },
});
