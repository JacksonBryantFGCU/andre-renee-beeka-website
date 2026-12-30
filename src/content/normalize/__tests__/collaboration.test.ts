import { describe, expect, it } from "vitest";
import { normalizeCollaboration } from "../collaboration";

type Entry = Parameters<typeof normalizeCollaboration>[0];

const entry = (fields: Partial<Entry>) =>
  normalizeCollaboration({ _id: "a", name: "Someone", ...fields } as Entry);

describe("normalizeCollaboration", () => {
  it("splits the article into paragraphs at empty lines", () => {
    expect(entry({ article: "One.\nStill one.\n\n  \nTwo.\n" }).article).toEqual(["One.\nStill one.", "Two."]);
  });

  it("lists article links in order, then a link left in the old field", () => {
    expect(
      entry({
        articleLinks: [
          { title: "Interview", url: "https://example.org/1" },
          { title: " ", url: "https://example.org/2" },
          { title: "No address yet", url: null },
        ],
        articleUrl: "https://example.org/old",
      }).articleLinks,
    ).toEqual([
      { title: "Interview", url: "https://example.org/1" },
      { title: undefined, url: "https://example.org/2" },
      { title: undefined, url: "https://example.org/old" },
    ]);
  });

  it("leaves out what has not been added", () => {
    expect(entry({})).toMatchObject({ article: [], era: "" });
    expect(entry({}).image).toBeUndefined();
    expect(entry({})).toMatchObject({ bio: [], articleLinks: [] });
  });

  it("hides the sample wording seeded into Studio, and keeps real text", () => {
    const sample = entry({
      eraLabel: "Placeholder era",
      relationshipDescription: "Toured with (unconfirmed placeholder relationship).",
    });
    expect(sample.era).toBe("");
    expect(sample.description).toBeUndefined();
    expect(entry({ eraLabel: "1997", relationshipDescription: "Carnegie Hall" })).toMatchObject({
      era: "1997",
      description: "Carnegie Hall",
    });
  });

  it("hides the removed photos but shows a newly uploaded one", () => {
    const photo = (ref: string) =>
      entry({ image: { asset: { _ref: ref, _type: "reference" } } as Entry["image"] }).image;

    expect(photo("image-28ab285d681a826e3c4b52d0f8393e9cc2cf9454-1125x1390-jpg")).toBeUndefined();
    expect(photo("image-0123456789abcdef0123456789abcdef01234567-800x1000-jpg")).toBeDefined();
  });

  it("never presents an unconfirmed relationship as verified", () => {
    expect(
      entry({ relationshipType: "unconfirmed", verification: { status: "verified" } as Entry["verification"] }).verification,
    ).toBe("unverified");
  });
});
