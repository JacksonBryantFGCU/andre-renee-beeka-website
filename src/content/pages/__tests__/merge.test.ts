import { describe, expect, it, vi } from "vitest";

vi.mock("@/sanity/lib/image", () => ({
  sanityImageUrl: (image: { asset?: { _ref?: string } }) => `https://cdn.test/${image.asset?._ref}.jpg`,
}));

const { mergeContent } = await import("../merge");
const { PAGE_DEFAULTS } = await import("../defaults");

const placeholder = { kind: "placeholder" as const, label: "Studio photo", ratio: "4/5" as const, treatment: "warm" };

const defaults = {
  hero: { title: "Built-in title", body: "Built-in body", cta: { label: "Go", href: "/albums" }, media: placeholder },
  stats: [
    { value: "1975", label: "Since" },
    { value: "6", label: "Releases" },
  ],
  tags: ["one", "two"],
};

describe("mergeContent", () => {
  it("returns the built-in content when Sanity has nothing", () => {
    expect(mergeContent(defaults, null)).toEqual(defaults);
    expect(mergeContent(defaults, undefined)).toEqual(defaults);
    expect(mergeContent(defaults, {})).toEqual(defaults);
  });

  it("uses Sanity text when it is filled in", () => {
    const merged = mergeContent(defaults, { hero: { title: "Edited title" } });
    expect(merged.hero.title).toBe("Edited title");
    expect(merged.hero.body).toBe("Built-in body");
    expect(merged.hero.cta).toEqual({ label: "Go", href: "/albums" });
  });

  it("ignores empty, whitespace-only and marker-only text", () => {
    const merged = mergeContent(defaults, { hero: { title: "", body: "\u200B\u200C\u200D" } });
    expect(merged.hero.title).toBe("Built-in title");
    expect(merged.hero.body).toBe("Built-in body");
  });

  it("ignores values of the wrong type and keys the site doesn't know", () => {
    const merged = mergeContent(defaults, { hero: { title: 42, extra: "x" }, stats: "nope" } as never);
    expect(merged.hero.title).toBe("Built-in title");
    expect(merged.stats).toEqual(defaults.stats);
    expect("extra" in merged.hero).toBe(false);
  });

  it("replaces lists when Sanity has items, filling gaps from the built-in items", () => {
    const merged = mergeContent(defaults, {
      stats: [{ _key: "a", value: "2001" }, { _key: "b", value: "9", label: "Albums" }, { _key: "c", label: "Extra" }],
    });
    expect(merged.stats).toEqual([
      { value: "2001", label: "Since" },
      { value: "9", label: "Albums" },
      { value: "1975", label: "Extra" },
    ]);
  });

  it("keeps built-in lists when the Sanity list is empty", () => {
    expect(mergeContent(defaults, { stats: [], tags: [] })).toEqual(defaults);
  });

  it("accepts string lists as plain strings or one-field objects", () => {
    expect(mergeContent(defaults, { tags: ["x", { _key: "k", _type: "t", section: "y" }] }).tags).toEqual(["x", "y"]);
  });

  it("ignores links to pages the site no longer has", () => {
    const nav = { cta: { label: "Gallery", href: "/gallery" }, links: [{ label: "Albums", href: "/albums" }] };
    expect(
      mergeContent(nav, {
        cta: { label: "Get in Touch", href: "/contact/#form" },
        links: [{ label: "Music", href: "/albums" }, { label: "Our Story", href: "/about" }],
      }),
    ).toEqual(nav);
    expect(mergeContent(nav, { links: [{ label: "Music", href: "/albums" }] }).links).toEqual([
      { label: "Music", href: "/albums" },
    ]);
  });

  it("keeps the placeholder frame until a photo is uploaded", () => {
    const merged = mergeContent(defaults, { hero: { media: { _type: "pageMedia", alt: "New label" } } });
    expect(merged.hero.media).toMatchObject({ kind: "placeholder", ratio: "4/5" });
  });

  it("swaps in an uploaded photo at the slot's original shape", () => {
    const merged = mergeContent(defaults, {
      hero: { media: { _type: "pageMedia", image: { asset: { _ref: "image-abc" } }, alt: "Andre on stage" } },
    });
    expect(merged.hero.media).toMatchObject({ kind: "image", src: "https://cdn.test/image-abc.jpg", alt: "Andre on stage", ratio: "4/5" });
  });

  it("round-trips every page's built-in content unchanged", () => {
    for (const value of Object.values(PAGE_DEFAULTS)) {
      expect(mergeContent(value as never, null)).toEqual(value);
    }
  });
});
