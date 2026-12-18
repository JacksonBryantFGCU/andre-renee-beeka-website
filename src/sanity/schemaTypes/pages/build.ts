import { defineArrayMember, defineField, defineType, type FieldDefinition } from "sanity";

/**
 * Builds a Studio form ("Pages" folder) from a page's built-in defaults in
 * src/content/pages/defaults.ts. The form always has exactly the fields the
 * site reads, so adding a piece of editable text is a one-place change.
 *
 * - Each top-level key becomes a tab (field group) and a collapsible section.
 * - Short strings become one-line inputs; longer ones become text areas.
 * - `{ label, href }` pairs become "Button / link" objects.
 * - Media slots become the shared `pageMedia` type (photo + description + caption + credit).
 * - Lists of objects become lists editors can add to, remove from and reorder.
 * - The built-in value is shown under every field as "Default: …", so editors
 *   can always see what will appear if they clear a field.
 */

/** Keys that describe layout or wiring, not editable content. Never shown. */
const HIDDEN_KEYS = new Set(["kind", "treatment", "ratio", "id", "verification", "verificationNote", "wide"]);

/** Friendly names for common keys. Anything else is turned from camelCase into words. */
const LABELS: Record<string, string> = {
  eyebrow: "Small label above the heading",
  headline: "Main heading",
  title: "Heading",
  lede: "Intro paragraph",
  body: "Paragraph",
  note: "Small note",
  status: "Status line",
  caption: "Caption",
  cta: "Button",
  primaryCta: "Main button",
  secondaryCta: "Second button",
  media: "Photo",
  images: "Photos",
  stats: "Stats row",
  seo: "Search engines (Google)",
  description: "Description",
  label: "Text",
  href: "Link",
  links: "Links",
  heading: "Heading",
  subtitle: "Subheading",
  text: "Text",
  paragraphs: "Biography paragraphs",
  unavailableLabel: "Note when a story has no link",
  viewLabel: "\"View\" button text",
  buyLabel: "\"Buy\" button text",
};

/** Optional extra help, keyed by "section.field" or just "field". */
const HELP: Record<string, string> = {
  href: "Where it goes. A page on this site starts with \"/\" (e.g. /albums); another website starts with https://.",
  "seo.description": "One or two sentences Google may show under this page's link. Not shown on the page itself.",
  eyebrow: "The small capitalised label that sits above the heading.",
  pendingLabel: "Shown next to entries that the artists haven't confirmed yet.",
  "contactSheet.media":
    "Only used while fewer than 5 gallery photos are marked Featured — otherwise the strip shows those featured gallery photos.",
  "partnership.media": "The two photos beside the partnership text.",
  "hero.stats": "The small facts under the buttons. Add, remove or reorder them.",
  "biography.paragraphs":
    "The shared story of Andre and Renee, one box per paragraph. Ignored if a \"duo\" profile is filled in under Artists.",
};

function humanize(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

function isLink(value: unknown): value is { label: string; href: string | null } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "label" in value &&
    "href" in value &&
    Object.keys(value).length === 2
  );
}

function isMedia(value: unknown): boolean {
  return typeof value === "object" && value !== null && "kind" in value && "ratio" in value;
}

function preview(text: string, max = 140): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function describe(key: string, path: string, defaultValue: unknown): string | undefined {
  const help = HELP[path] ?? HELP[key];
  const def =
    typeof defaultValue === "string" && defaultValue
      ? `Default: "${preview(defaultValue)}"`
      : typeof defaultValue === "number"
        ? `Default: ${defaultValue}`
        : undefined;
  return [help, def].filter(Boolean).join(" ") || undefined;
}

function fieldFor(key: string, value: unknown, path: string, group?: string): FieldDefinition | null {
  if (HIDDEN_KEYS.has(key)) return null;
  const base = { name: key, title: humanize(key), ...(group ? { group } : {}) };

  if (typeof value === "string") {
    const long = value.length > 70 || value.includes("\n");
    return defineField({
      ...base,
      type: long ? "text" : "string",
      ...(long ? { rows: Math.min(6, Math.max(2, Math.ceil(value.length / 90))) } : {}),
      description: describe(key, path, value),
    } as FieldDefinition);
  }
  if (typeof value === "number") return defineField({ ...base, type: "number", description: describe(key, path, value) });
  if (typeof value === "boolean") return defineField({ ...base, type: "boolean" });

  if (isMedia(value)) {
    return defineField({
      ...base,
      type: "pageMedia",
      description:
        "Upload a photo to replace the placeholder frame. Leave the photo empty to keep the placeholder.",
    });
  }

  if (isLink(value)) {
    return defineField({
      ...base,
      type: "object",
      options: { columns: 2 },
      fields: [
        defineField({ name: "label", title: "Button text", type: "string", description: describe("label", `${path}.label`, value.label) }),
        defineField({ name: "href", title: "Link", type: "string", description: HELP.href }),
      ],
    });
  }

  if (Array.isArray(value)) {
    const first = value[0];
    if (typeof first === "string" || first === undefined) {
      const long = (value as unknown[]).some((item) => typeof item === "string" && item.length > 70);
      return defineField({
        ...base,
        type: "array",
        description: describe(key, path, undefined),
        of: [defineArrayMember(long ? { type: "text", rows: 4 } : { type: "string" })],
      });
    }
    if (isMedia(first)) {
      return defineField({
        ...base,
        type: "array",
        description: [HELP[path], "Add, remove or drag photos to reorder. Empty photos keep the placeholder frame."]
          .filter(Boolean)
          .join(" "),
        of: [defineArrayMember({ type: "pageMedia" })],
      });
    }
    if (typeof first === "object" && first !== null) {
      const sample = Object.assign({}, ...value) as Record<string, unknown>;
      const fields = Object.entries(sample)
        .map(([k, v]) => fieldFor(k, v, `${path}.${k}`))
        .filter((f): f is FieldDefinition => f !== null);
      const titleKey = ["label", "title", "name", "value"].find((k) => k in sample) ?? Object.keys(sample)[0];
      const subtitleKey = ["href", "value", "label"].find((k) => k in sample && k !== titleKey);
      return defineField({
        ...base,
        type: "array",
        description: "Click an item to edit it, \"Add item\" to add one, or drag ⠿ to reorder.",
        of: [
          defineArrayMember({
            type: "object",
            name: `${key}Item`,
            fields,
            preview: { select: { title: titleKey, subtitle: subtitleKey ?? titleKey } },
          }),
        ],
      });
    }
  }

  if (typeof value === "object" && value !== null) {
    const fields = Object.entries(value)
      .map(([k, v]) => fieldFor(k, v, `${path}.${k}`))
      .filter((f): f is FieldDefinition => f !== null);
    if (fields.length === 0) return null;
    return defineField({ ...base, type: "object", options: { collapsible: true, collapsed: false }, fields });
  }

  return null;
}

export interface PageSchemaOptions {
  name: string;
  title: string;
  /** Shown at the top of the form. */
  description: string;
  defaults: Record<string, unknown>;
  /** Friendly tab names for top-level sections. */
  sectionTitles?: Record<string, string>;
  /** Extra fields placed first (e.g. the home page section order). */
  extraFields?: FieldDefinition[];
  /** Top-level keys handled by `extraFields` instead of the generator. */
  skipKeys?: string[];
}

export function definePage({ name, title, description, defaults, sectionTitles = {}, extraFields = [], skipKeys = [] }: PageSchemaOptions) {
  const sections = Object.keys(defaults).filter((k) => !skipKeys.includes(k));
  const groups = sections.map((key) => ({ name: key, title: sectionTitles[key] ?? humanize(key) }));
  const fields = sections
    .map((key) => {
      const field = fieldFor(key, defaults[key], key, key);
      if (!field) return null;
      return { ...field, title: sectionTitles[key] ?? field.title } as FieldDefinition;
    })
    .filter((f): f is FieldDefinition => f !== null);

  return defineType({
    name,
    title,
    type: "document",
    description,
    groups: [...(extraFields.length ? [{ name: "layout", title: "Layout" }] : []), ...groups],
    fields: [...extraFields, ...fields],
    preview: { prepare: () => ({ title }) },
  });
}
