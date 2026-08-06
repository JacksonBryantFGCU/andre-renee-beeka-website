/**
 * JSON-LD embedding.
 *
 * A `<script type="application/ld+json">` block is parsed by the HTML parser
 * before any JSON parser sees it, so the *only* thing that matters for safety
 * is that the serialized text cannot terminate the script element. A title
 * containing `</script>` — whether an editor typed it in Studio or an attacker
 * did — would otherwise close the block and let everything after it be parsed
 * as markup.
 *
 * `JSON.stringify` does not escape `<`, `>`, or `&`, so this does.
 */

/**
 * U+2028 LINE SEPARATOR and U+2029 PARAGRAPH SEPARATOR, built from their code
 * points rather than written literally so they stay visible in source review
 * (both render as zero-width in most editors).
 */
const LINE_TERMINATOR = String.fromCharCode(0x2028);
const PARAGRAPH_TERMINATOR = String.fromCharCode(0x2029);
const LINE_TERMINATORS = new RegExp(`[${LINE_TERMINATOR}${PARAGRAPH_TERMINATOR}]`, "g");

/**
 * Serializes a value for embedding in a `<script type="application/ld+json">`
 * element.
 *
 * - `<` and `>` are escaped so no tag — `</script>`, `<!--`, `<img>` — can be
 *   formed from the data.
 * - `&` is escaped so an HTML entity cannot reconstruct one of the above.
 * - U+2028/U+2029 are escaped because they are valid JSON but illegal raw in
 *   a JavaScript string literal, which some consumers still parse as JS.
 *
 * All four escapes are `\uXXXX` sequences, which are valid inside a JSON
 * string, so the output remains parseable JSON with identical values.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(LINE_TERMINATORS, (character) =>
      character === LINE_TERMINATOR ? "\\u2028" : "\\u2029",
    );
}
