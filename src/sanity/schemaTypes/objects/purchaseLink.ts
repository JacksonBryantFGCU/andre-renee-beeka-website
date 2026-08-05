import { defineField, defineType } from "sanity";

export const purchaseLink = defineType({
  name: "purchaseLink",
  title: "Purchase link",
  type: "object",
  fields: [
    defineField({
      name: "kind",
      title: "Kind",
      type: "string",
      options: {
        list: [
          { title: "Placeholder — no live purchasing yet", value: "placeholder" },
          { title: "External — links to a retailer or provider", value: "external" },
        ],
        layout: "radio",
      },
      initialValue: "placeholder",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "url",
      title: "URL",
      type: "url",
      description: "Required once this becomes an external purchase link. No secret keys — public URLs only.",
      hidden: ({ parent }) => parent?.kind !== "external",
      validation: (rule) =>
        rule.uri({ scheme: ["http", "https"] }).custom((value, context) => {
          const parent = context.parent as { kind?: string } | undefined;
          if (parent?.kind === "external" && !value) {
            return "A URL is required for an external purchase link.";
          }
          return true;
        }),
    }),
    defineField({
      name: "provider",
      title: "Provider",
      type: "string",
      options: {
        list: [
          { title: "Stripe", value: "stripe" },
          { title: "Bandcamp", value: "bandcamp" },
          { title: "PayPal", value: "paypal" },
          { title: "Other", value: "other" },
        ],
      },
      hidden: ({ parent }) => parent?.kind !== "external",
    }),
    defineField({
      name: "note",
      title: "Note",
      type: "string",
      description: "E.g. \"Online purchasing will be available at launch.\"",
    }),
    defineField({
      name: "enabled",
      title: "Enabled",
      type: "boolean",
      initialValue: true,
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
    }),
  ],
  preview: {
    select: { kind: "kind", provider: "provider", note: "note" },
    prepare({ kind, provider, note }) {
      return {
        title: kind === "external" ? `External · ${provider || "unspecified provider"}` : "Placeholder",
        subtitle: note,
      };
    },
  },
});
