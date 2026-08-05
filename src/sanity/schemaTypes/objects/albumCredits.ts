import { defineField, defineType } from "sanity";

/**
 * A single repeatable credit entry (e.g. "Produced by" / "Andre Beeka").
 * Albums hold an array of these rather than hardcoded credit fields, so any
 * number of roles can be listed.
 */
export const albumCredits = defineType({
  name: "albumCredits",
  title: "Credit",
  type: "object",
  fields: [
    defineField({
      name: "role",
      title: "Role",
      type: "string",
      description: "E.g. \"Produced by\", \"Engineered by\", \"Band\".",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "names",
      title: "Names",
      type: "array",
      of: [{ type: "string" }],
      description: "One or more names credited for this role.",
      validation: (rule) => rule.min(1),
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
      description: "Full credits must be confirmed by the artists before publication.",
    }),
  ],
  preview: {
    select: { title: "role", names: "names" },
    prepare({ title, names }) {
      return { title, subtitle: Array.isArray(names) ? names.join(", ") : undefined };
    },
  },
});
