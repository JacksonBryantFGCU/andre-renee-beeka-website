import { describe, expect, it } from "vitest";
import { normalizeCollaboration } from "../collaboration";

type Entry = Parameters<typeof normalizeCollaboration>[0];

const entry = (fields: Partial<Entry>) =>
  normalizeCollaboration({ _id: "a", name: "Someone", ...fields } as Entry);

describe("normalizeCollaboration", () => {
  it("splits the article into paragraphs at empty lines", () => {
    expect(entry({ article: "One.\nStill one.\n\n  \nTwo.\n" }).article).toEqual(["One.\nStill one.", "Two."]);
  });

  it("leaves out what has not been added", () => {
    expect(entry({})).toMatchObject({ article: [], era: "" });
    expect(entry({}).image).toBeUndefined();
    expect(entry({}).articleUrl).toBeUndefined();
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

  it("never presents an unconfirmed relationship as verified", () => {
    expect(
      entry({ relationshipType: "unconfirmed", verification: { status: "verified" } as Entry["verification"] }).verification,
    ).toBe("unverified");
  });
});
