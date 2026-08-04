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
      description: "Stable machine identifier for this format, e.g. \"vinyl\". Used to key the format in the UI.",
      validation: (rule) =>
        rule
          .required()
          .regex(/^[a-z0-9-]+$/, { name: "lowercase, numbers, hyphens" }),
    }),
    defineField({
      name: "label",
      title: "Label",
      type: "string",
      description: "Display label, e.g. \"Vinyl\".",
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
      description: "Numeric price used for sorting and logic (e.g. \"from $X\").",
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "currency",
      title: "Currency",
      type: "string",
      initialValue: "USD",
    }),
    defineField({
      name: "physical",
      title: "Physical item",
      type: "boolean",
      description: "Whether this format ships a physical product.",
      initialValue: true,
    }),
    defineField({
      name: "enabled",
      title: "Enabled",
      type: "boolean",
      description: "Whether this format is currently offered.",
      initialValue: true,
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      type: "number",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
      description: "Pricing must be confirmed by the artists before publication.",
    }),
  ],
  preview: {
    select: { title: "label", price: "price", currency: "currency", enabled: "enabled" },
    prepare({ title, price, currency, enabled }) {
      const priceLabel = typeof price === "number" ? `${currency || "USD"} ${price}` : "Price TBA";
      return { title, subtitle: enabled === false ? `${priceLabel} · disabled` : priceLabel };
    },
  },
});
