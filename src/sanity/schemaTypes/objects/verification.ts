import { defineField, defineType } from "sanity";

/**
 * Publication status of a factual claim.
 *
 * Named collaborators, biographies, donation details, album facts, quotes,
 * and commercial information must be confirmed by the artists before
 * publication. This object never blocks saving incomplete prototype content —
 * it only records whether a fact is safe to present publicly as confirmed.
 */
export const verification = defineType({
  name: "verification",
  title: "Verification",
  type: "object",
  fields: [
    defineField({
      name: "status",
      title: "Status",
      type: "string",
      options: {
        list: [
          { title: "Unverified — not yet confirmed by the artists", value: "unverified" },
          { title: "Verified — confirmed by the artists", value: "verified" },
        ],
        layout: "radio",
      },
      initialValue: "unverified",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "note",
      title: "Note",
      type: "text",
      rows: 2,
      description: "Why this is unverified, or who confirmed it and when.",
    }),
    defineField({
      name: "verifiedAt",
      title: "Verified at",
      type: "date",
      hidden: ({ parent }) => parent?.status !== "verified",
    }),
    defineField({
      name: "verifiedBy",
      title: "Verified by",
      type: "string",
      hidden: ({ parent }) => parent?.status !== "verified",
    }),
  ],
  preview: {
    select: { status: "status", note: "note" },
    prepare({ status, note }) {
      return {
        title: status === "verified" ? "Verified" : "Unverified",
        subtitle: note,
      };
    },
  },
});
