import { defineField, defineType } from "sanity";

export const donationCommitment = defineType({
  name: "donationCommitment",
  title: "Donation commitment",
  type: "object",
  description:
    "A charitable contribution commitment tied to purchases of this release. This is a legal/commercial statement — every field must be approved by the artists before publication.",
  fields: [
    defineField({
      name: "enabled",
      title: "Enabled",
      type: "boolean",
      description: "Whether a donation commitment applies to this release.",
      initialValue: false,
    }),
    defineField({
      name: "contributionType",
      title: "Contribution type",
      type: "string",
      options: {
        list: [
          { title: "Percentage", value: "percentage" },
          { title: "Fixed amount", value: "fixedAmount" },
        ],
        layout: "radio",
      },
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "percentage",
      title: "Percentage",
      type: "number",
      description: "E.g. 20 for 20%.",
      hidden: ({ parent }) => !parent?.enabled || parent?.contributionType !== "percentage",
      validation: (rule) => rule.min(0).max(100),
    }),
    defineField({
      name: "fixedAmount",
      title: "Fixed amount",
      type: "number",
      hidden: ({ parent }) => !parent?.enabled || parent?.contributionType !== "fixedAmount",
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "currency",
      title: "Currency",
      type: "string",
      initialValue: "USD",
      hidden: ({ parent }) => !parent?.enabled || parent?.contributionType !== "fixedAmount",
    }),
    defineField({
      name: "calculationBasis",
      title: "Calculation basis",
      type: "string",
      options: {
        list: [
          { title: "Purchase price", value: "purchasePrice" },
          { title: "Gross sales", value: "grossSales" },
          { title: "Net proceeds", value: "netProceeds" },
          { title: "Fixed amount per purchase", value: "fixedAmountPerPurchase" },
        ],
      },
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "organizationName",
      title: "Organization name",
      type: "string",
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "organizationUrl",
      title: "Organization URL",
      type: "url",
      hidden: ({ parent }) => !parent?.enabled,
      validation: (rule) => rule.uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "startDate",
      title: "Start date",
      type: "date",
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "endDate",
      title: "End date",
      type: "date",
      hidden: ({ parent }) => !parent?.enabled,
      validation: (rule) =>
        rule.custom((endDate, context) => {
          const parent = context.parent as { startDate?: string } | undefined;
          if (endDate && parent?.startDate && new Date(endDate as string) < new Date(parent.startDate)) {
            return "End date should be after the start date.";
          }
          return true;
        }).warning(),
    }),
    defineField({
      name: "disclosure",
      title: "Disclosure",
      type: "text",
      rows: 3,
      description: "Public-facing description of the commitment, e.g. \"20% of net proceeds...\".",
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "retailPurchaseDisclaimer",
      title: "Retail purchase disclaimer",
      type: "text",
      rows: 2,
      description: "Required legal clarification, e.g. \"This is a retail purchase, not a tax-deductible donation.\"",
      hidden: ({ parent }) => !parent?.enabled,
    }),
    defineField({
      name: "verification",
      title: "Verification",
      type: "verification",
      description: "Donation details are a legal statement and must be approved before publication.",
    }),
  ],
  preview: {
    select: {
      enabled: "enabled",
      org: "organizationName",
      pct: "percentage",
      fixed: "fixedAmount",
      currency: "currency",
    },
    prepare({ enabled, org, pct, fixed, currency }) {
      if (!enabled) return { title: "Donation commitment — disabled" };
      const amount = typeof pct === "number" ? `${pct}%` : typeof fixed === "number" ? `${currency || "USD"} ${fixed}` : "amount TBD";
      return { title: org || "Organization TBD", subtitle: amount };
    },
  },
});
