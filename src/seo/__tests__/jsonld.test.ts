import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "../jsonld";

/**
 * The threat these tests cover: an album title, gallery caption, or site
 * setting typed into Studio ends up inside a `<script type="application/
 * ld+json">` block. If the serializer leaves `<` intact, that content can
 * close the script element and everything after it is parsed as markup.
 */
describe("serializeJsonLd", () => {
  it("escapes a closing script tag so the block cannot be terminated", () => {
    const output = serializeJsonLd({ name: "</script><img src=x onerror=alert(1)>" });

    expect(output).not.toContain("</script>");
    expect(output).not.toContain("<");
    expect(output).not.toContain(">");
    expect(output).toContain("\\u003c");
  });

  it("escapes a case-varied closing tag", () => {
    expect(serializeJsonLd({ name: "</ScRiPt>" }).toLowerCase()).not.toContain("</script>");
  });

  it("escapes ampersands so an HTML entity cannot rebuild a tag", () => {
    const output = serializeJsonLd({ name: "&lt;/script&gt;" });

    expect(output).not.toContain("&");
    expect(output).toContain("\\u0026");
  });

  it("escapes U+2028 and U+2029, which are legal JSON but illegal in a JS string", () => {
    const output = serializeJsonLd({ name: `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c` });

    expect(output).toContain("\\u2028");
    expect(output).toContain("\\u2029");
    expect(output).not.toContain(String.fromCharCode(0x2028));
    expect(output).not.toContain(String.fromCharCode(0x2029));
  });

  it("escapes content nested anywhere in the graph, not just at the top level", () => {
    const output = serializeJsonLd({
      "@type": "MusicAlbum",
      track: [{ "@type": "MusicRecording", name: "</script>" }],
    });

    expect(output).not.toContain("<");
  });

  it("remains valid JSON with the original values intact", () => {
    const original = {
      name: "</script> & <b>bold</b>",
      nested: { text: `line${String.fromCharCode(0x2028)}break` },
    };

    expect(JSON.parse(serializeJsonLd(original))).toEqual(original);
  });

  it("escapes strings that appear as object keys, not only as values", () => {
    const output = serializeJsonLd({ "</script>": "value" });

    expect(output).not.toContain("<");
    expect(JSON.parse(output)).toEqual({ "</script>": "value" });
  });
});
