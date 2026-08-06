import { describe, expect, it } from "vitest";
import { buildSitemapEntries } from "../sitemap-entries";

const ORIGIN = "https://beeka.example.com";
const SLUGS = ["the-long-room", "two-rivers"];

function urls(...args: Parameters<typeof buildSitemapEntries>) {
  return buildSitemapEntries(...args).map((entry) => entry.url);
}

describe("buildSitemapEntries", () => {
  it("includes every fixed public route", () => {
    expect(urls(ORIGIN, [])).toEqual([
      ORIGIN,
      `${ORIGIN}/albums`,
      `${ORIGIN}/about`,
      `${ORIGIN}/across-the-years`,
      `${ORIGIN}/gallery`,
      `${ORIGIN}/press`,
      `${ORIGIN}/contact`,
    ]);
  });

  it("includes each published album with a valid slug", () => {
    const result = urls(ORIGIN, SLUGS);

    expect(result).toContain(`${ORIGIN}/albums/the-long-room`);
    expect(result).toContain(`${ORIGIN}/albums/two-rivers`);
  });

  it("excludes the Checkout return page, Studio, design-system, and the API", () => {
    const result = urls(ORIGIN, SLUGS).join("\n");

    expect(result).not.toContain("/purchase");
    expect(result).not.toContain("/studio");
    expect(result).not.toContain("/design-system");
    expect(result).not.toContain("/api");
    expect(result).not.toContain("session_id");
  });

  it("removes duplicate album slugs", () => {
    const result = urls(ORIGIN, ["two-rivers", "two-rivers", "two-rivers"]);

    expect(result.filter((url) => url.endsWith("/albums/two-rivers"))).toHaveLength(1);
  });

  it("drops albums whose slug is missing or unusable", () => {
    const result = urls(ORIGIN, ["two-rivers", null, "", "../purchase/success", "a b", undefined]);

    expect(result.filter((url) => url.includes("/albums/"))).toEqual([
      `${ORIGIN}/albums/two-rivers`,
    ]);
  });

  it("emits an empty sitemap rather than guessing an origin", () => {
    expect(buildSitemapEntries(null, SLUGS)).toEqual([]);
  });

  it("never emits a relative URL, a trailing slash, or a duplicate", () => {
    const result = urls(ORIGIN, SLUGS);

    for (const url of result) {
      expect(url.startsWith(`${ORIGIN}`)).toBe(true);
      expect(url.endsWith("/")).toBe(false);
    }
    expect(new Set(result).size).toBe(result.length);
  });

  it("never emits a lastModified date, which would be fabricated", () => {
    for (const entry of buildSitemapEntries(ORIGIN, SLUGS)) {
      expect(entry).not.toHaveProperty("lastModified");
    }
  });

  it("gives every entry a priority and a change frequency", () => {
    for (const entry of buildSitemapEntries(ORIGIN, SLUGS)) {
      expect(typeof entry.priority).toBe("number");
      expect(entry.changeFrequency).toBeTruthy();
    }
  });

  it("still lists the fixed routes when the catalogue is empty", () => {
    expect(urls(ORIGIN, [])).toHaveLength(7);
  });
});
