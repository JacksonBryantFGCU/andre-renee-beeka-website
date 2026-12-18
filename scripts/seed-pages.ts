/**
 * Copies every page's current wording and photo slots into Sanity, so the
 * editors start from what the site already says instead of empty forms.
 *
 *   pnpm seed:pages                       → production and tutorial datasets
 *   SEED_DATASET=tutorial pnpm seed:pages  → one dataset only
 *   SEED_OVERWRITE=1 pnpm seed:pages       → replace existing page documents
 *
 * (Settings go in environment variables because `sanity exec` rejects
 * unknown flags. In PowerShell: $env:SEED_DATASET="tutorial"; pnpm seed:pages)
 *
 * By default it never overwrites anything: a missing page document is
 * created, and on an existing one only fields that are still missing are
 * filled in (setIfMissing) — so new fields added to the code later show up
 * pre-filled when the script is run again. Site Settings gets the same
 * treatment for the logo text and site description. The hardcoded copies in src/data stay in place
 * as the fallback the site uses whenever Sanity is slow or unavailable.
 */
import { getCliClient } from "sanity/cli";
import { PAGE_DEFAULTS } from "../src/content/pages/defaults";
import { siteSettings as builtInSiteSettings } from "../src/data/site";

const HIDDEN_KEYS = new Set(["kind", "treatment", "ratio", "id", "verification", "verificationNote", "wide"]);

let keyCounter = 0;
const nextKey = () => `seed${(keyCounter++).toString(36).padStart(4, "0")}`;

function isMedia(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && "kind" in value && "ratio" in value;
}

function toMedia(value: Record<string, unknown>) {
  const alt = (value.label as string | undefined) || (value.alt as string | undefined);
  return {
    _type: "pageMedia",
    ...(alt ? { alt } : {}),
    ...(value.caption ? { caption: value.caption } : {}),
    ...(value.credit ? { credit: value.credit } : {}),
  };
}

function convert(value: unknown, key: string): unknown {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value === null || value === undefined) return undefined;
  if (isMedia(value)) return toMedia(value);
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item;
      if (isMedia(item)) return { _key: nextKey(), ...toMedia(item) };
      return { _key: nextKey(), _type: `${key}Item`, ...(convert(item, key) as object) };
    });
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (HIDDEN_KEYS.has(k)) continue;
      const converted = convert(v, k);
      if (converted !== undefined) out[k] = converted;
    }
    return out;
  }
  return undefined;
}

function toDocument(type: string, defaults: Record<string, unknown>) {
  const { sections, ...rest } = defaults as Record<string, unknown> & { sections?: string[] };
  const body = convert(rest, type) as Record<string, unknown>;
  return {
    _id: type,
    _type: type,
    ...(sections
      ? { sections: sections.map((section) => ({ _key: nextKey(), _type: "homeSection", section })) }
      : {}),
    ...body,
  };
}

/** Leaf paths ("hero.cta.label") → values, stopping at arrays and photo slots. */
function leafPaths(value: Record<string, unknown>, prefix = ""): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith("_")) continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v) && (v as { _type?: string })._type !== "pageMedia") {
      Object.assign(out, leafPaths(v as Record<string, unknown>, path));
    } else out[path] = v;
  }
  return out;
}

async function main() {
  const datasetArg = process.env.SEED_DATASET;
  const overwrite = process.env.SEED_OVERWRITE === "1";
  const datasets = datasetArg ? [datasetArg] : ["production", "tutorial"];
  const base = getCliClient({ apiVersion: "2025-01-01" });

  for (const dataset of datasets) {
    const client = base.withConfig({ dataset });
    const tx = client.transaction();
    for (const [type, defaults] of Object.entries(PAGE_DEFAULTS)) {
      const doc = toDocument(type, defaults as Record<string, unknown>);
      if (overwrite) tx.createOrReplace(doc);
      else {
        tx.createIfNotExists(doc);
        // Parent objects first, so nested setIfMissing paths have somewhere to go.
        const { _id, ...rest } = doc;
        const fields: Record<string, unknown> = { ...rest };
        delete fields._type;
        const parents = Object.fromEntries(
          Object.entries(fields).filter(([, v]) => v && typeof v === "object" && !Array.isArray(v)).map(([k]) => [k, {}]),
        );
        tx.patch(_id, (patch) => patch.setIfMissing(parents).setIfMissing(leafPaths(fields)));
      }
    }
    const settingsId = await client.fetch<string | null>(`*[_type == "siteSettings" && !(_id in path("drafts.**"))][0]._id`);
    if (settingsId) {
      tx.patch(settingsId, (patch) =>
        patch.setIfMissing({
          wordmarkPrimary: builtInSiteSettings.name,
          wordmarkSecondary: builtInSiteSettings.tagline,
          siteDescription: builtInSiteSettings.description,
        }),
      );
    }
    await tx.commit();
    const existing = await client.fetch<string[]>(`*[_id in $ids]._id`, { ids: Object.keys(PAGE_DEFAULTS) });
    console.log(`${dataset}: ${existing.length}/${Object.keys(PAGE_DEFAULTS).length} page documents present`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
