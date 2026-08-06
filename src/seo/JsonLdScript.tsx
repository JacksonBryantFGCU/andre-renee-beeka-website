import { serializeJsonLd } from "./jsonld";

/**
 * Renders a JSON-LD block, or nothing when the builder declined to produce
 * one. Every structured-data builder in `structured-data.ts` returns `null`
 * for content it cannot stand behind, so a `null` here is the normal,
 * expected case — not an error path.
 *
 * `dangerouslySetInnerHTML` is required: React would otherwise HTML-escape
 * the JSON into something no crawler can parse. `serializeJsonLd` is what
 * makes that safe — see its module note.
 *
 * (Named `JsonLdScript` rather than `JsonLd` so the filename cannot collide
 * with `jsonld.ts` on case-insensitive filesystems.)
 */
export function JsonLdScript({ data }: { data: unknown | null }) {
  if (!data) return null;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
      type="application/ld+json"
    />
  );
}
