import { defineField, defineType } from "sanity";

export const albumFormat = defineType({
  name: "albumFormat",
  title: "Album format",
  type: "object",
  fields: [
    defineField({
      name: "id",
      title: "ID",
      type: "string",
      description: "A short code for this format, e.g. \"cd\" or \"vinyl\" — lowercase letters, numbers and hyphens, no spaces.",
      validation: (rule) =>
        rule
          .required()
          .regex(/^[a-z0-9-]+$/, { name: "lowercase, numbers, hyphens" }),
    }),
    defineField({
      name: "label",
      title: "Label",
      type: "string",
      description: "The name shown to buyers, e.g. \"Vinyl LP\" or \"CD\".",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "formatType",
      title: "Format type",
      type: "string",
      options: {
        list: [
          { title: "Vinyl", value: "vinyl" },
          { title: "CD", value: "cd" },
          { title: "Digital", value: "digital" },
          { title: "Other", value: "other" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "price",
      title: "Price",
      type: "number",
      description: "The price as a plain number, e.g. 15 for $15.00 or 12.99 for $12.99. No dollar sign.",
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "currency",
      title: "Currency",
      type: "string",
      description: "Leave as USD unless told otherwise.",
      initialValue: "USD",
    }),
    defineField({
      name: "physical",
      title: "Physical item",
      type: "boolean",
      description: "On for things that get shipped (vinyl, CD). Off for digital downloads.",
      initialValue: true,
    }),
    defineField({
      name: "enabled",
      title: "Enabled",
      type: "boolean",
      description: "Turn off to hide this format from the site without deleting it.",
      initialValue: true,
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      type: "number",
      description: "Order the formats are listed in. Lower numbers come first.",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
      description: "Pricing must be confirmed by the artists before publication.",
    }),

    // -- Digital commerce (Phase 7A foundation) --------------------------
    // Visible only for `formatType: "digital"`. No credentials, webhook
    // secrets, or presigned URLs are ever stored here — only identifiers
    // and shape-level configuration that the server-side readiness
    // resolver and (in a later phase) Checkout/download endpoints read.
    defineField({
      name: "commerceEnabled",
      title: "Commerce enabled",
      type: "boolean",
      description:
        "Whether this digital format should be offered through Stripe Checkout. Distinct from \"Enabled\" above, which controls whether the format is shown at all.",
      initialValue: false,
      hidden: ({ parent }) => parent?.formatType !== "digital",
    }),
    defineField({
      name: "stripePriceId",
      title: "Stripe Price ID",
      type: "string",
      description:
        "From the Stripe Dashboard (Test mode → Product catalog → your product → Pricing). Looks like \"price_...\". This identifies the price a Checkout Session will charge — never trust a price supplied by the browser.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { formatType?: string; commerceEnabled?: boolean } | undefined;
          if (parent?.formatType !== "digital") return true;
          if (!value) {
            return parent.commerceEnabled
              ? "A Stripe Price ID is required while commerce is enabled for this format."
              : true;
          }
          return /^price_[A-Za-z0-9]+$/.test(value)
            ? true
            : "Doesn't look like a Stripe Price ID (expected \"price_...\").";
        }),
    }),
    defineField({
      name: "stripeProductId",
      title: "Stripe Product ID (optional)",
      type: "string",
      description:
        "From the Stripe Dashboard (Test mode → Product catalog → your product). Looks like \"prod_...\". Informational only — Checkout uses the Price ID above.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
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
      description:
        "The price in minor currency units (e.g. cents) that this Stripe Price is expected to charge, e.g. 1200 for $12.00. Used to detect drift between this record and the live Stripe Price — not sent to Stripe.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      validation: (rule) => rule.integer().positive().warning("Should be a whole number of minor units (e.g. cents)."),
    }),
    defineField({
      name: "r2ObjectKey",
      title: "R2 object key (private)",
      type: "string",
      description:
        "The private Cloudflare R2 object key for the downloadable file, e.g. \"albums/the-long-room/the-long-room.zip\". This is a key in a private bucket, never a public URL, and is only ever read on the server.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { formatType?: string; downloadEnabled?: boolean } | undefined;
          if (parent?.formatType !== "digital") return true;
          if (!value) {
            return parent.downloadEnabled
              ? "An R2 object key is required while download is enabled for this format."
              : true;
          }
          if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || value.startsWith("/")) {
            return "Must be a relative object key, not a URL or absolute path.";
          }
          return true;
        }),
    }),
    defineField({
      name: "downloadFilename",
      title: "Download filename",
      type: "string",
      description: "The filename the customer's browser will save the download as, e.g. \"the-long-room.zip\".",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      validation: (rule) =>
        rule.custom((value) =>
          !value || (!value.includes("/") && !value.includes("\\"))
            ? true
            : "Filename must not contain a path separator.",
        ),
    }),
    defineField({
      name: "contentType",
      title: "Content type",
      type: "string",
      description: "MIME type of the download, e.g. \"application/zip\".",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      options: {
        list: [
          { title: "ZIP archive", value: "application/zip" },
          { title: "FLAC audio", value: "audio/flac" },
          { title: "WAV audio", value: "audio/wav" },
          { title: "MP3 audio", value: "audio/mpeg" },
        ],
      },
    }),
    defineField({
      name: "approxFileSizeBytes",
      title: "Approximate file size (bytes)",
      type: "number",
      description: "Informational only, e.g. for display copy. Not used to validate the actual object.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
      validation: (rule) => rule.integer().positive(),
    }),
    defineField({
      name: "downloadEnabled",
      title: "Download enabled",
      type: "boolean",
      description: "Whether a customer download should be issued after purchase. Requires the R2 fields above.",
      initialValue: false,
      hidden: ({ parent }) => parent?.formatType !== "digital",
    }),
    defineField({
      name: "internalFulfillmentNote",
      title: "Internal fulfillment note",
      type: "text",
      rows: 2,
      description: "Internal notes for whoever manages fulfillment. Never shown publicly.",
      hidden: ({ parent }) => parent?.formatType !== "digital",
    }),
    defineField({
      name: "commerceVerificationStatus",
      title: "Commerce verification status",
      type: "string",
      description:
        "Whether the Stripe Price and R2 download for this format have been checked and confirmed correct by a maintainer. Separate from the general \"Verification\" above, which covers factual/editorial content.",
      options: {
        list: [
          { title: "Unverified — not yet checked", value: "unverified" },
          { title: "Verified — confirmed correct", value: "verified" },
        ],
        layout: "radio",
      },
      initialValue: "unverified",
      hidden: ({ parent }) => parent?.formatType !== "digital",
    }),
  ],
  preview: {
    select: {
      title: "label",
      price: "price",
      currency: "currency",
      enabled: "enabled",
      commerceEnabled: "commerceEnabled",
      stripePriceId: "stripePriceId",
      downloadEnabled: "downloadEnabled",
      r2ObjectKey: "r2ObjectKey",
    },
    prepare({ title, price, currency, enabled, commerceEnabled, stripePriceId, downloadEnabled, r2ObjectKey }) {
      const priceLabel = typeof price === "number" ? `${currency || "USD"} ${price}` : "Price TBA";
      const flags: string[] = [];
      if (enabled === false) flags.push("disabled");
      if (commerceEnabled && !stripePriceId) flags.push("commerce: missing Price ID");
      else if (commerceEnabled) flags.push("commerce: on");
      if (downloadEnabled && !r2ObjectKey) flags.push("download: missing object key");
      return { title, subtitle: flags.length > 0 ? `${priceLabel} · ${flags.join(" · ")}` : priceLabel };
    },
  },
});
