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

  it("never presents an unconfirmed relationship as verified", () => {
    expect(
      entry({ relationshipType: "unconfirmed", verification: { status: "verified" } as Entry["verification"] }).verification,
    ).toBe("unverified");
  });
});
