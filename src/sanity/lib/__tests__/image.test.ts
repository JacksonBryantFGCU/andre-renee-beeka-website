import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The regression these tests lock in: `src/content/normalize/shared.ts` — which
 * every page reaches through `@/content` — imports this module. If it imported
 * `src/sanity/env.ts` (which throws at import time on missing variables), a
 * build with no Sanity project configured would fail while collecting page
 * data instead of falling back to placeholder media.
 *
 * The module caches its builder on first use, so each test resets the module
 * registry before re-importing it under a different environment.
 */

const ORIGINAL = {
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
};

async function loadFresh() {
  vi.resetModules();
  return import("../image");
}

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  delete process.env.NEXT_PUBLIC_SANITY_DATASET;
});

afterEach(() => {
  if (ORIGINAL.projectId) process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = ORIGINAL.projectId;
  if (ORIGINAL.dataset) process.env.NEXT_PUBLIC_SANITY_DATASET = ORIGINAL.dataset;
});

const SOURCE = { _type: "image" as const, asset: { _ref: "image-abc-1200x1600-jpg", _type: "reference" as const } };

describe("with no Sanity project configured", () => {
  it("imports without throwing", async () => {
    await expect(loadFresh()).resolves.toBeDefined();
  });

  it("returns undefined instead of a broken URL", async () => {
    const { sanityImageUrl } = await loadFresh();

    expect(sanityImageUrl(SOURCE, { width: 1600 })).toBeUndefined();
  });

  it("returns null from the raw builder", async () => {
    const { urlFor } = await loadFresh();

    expect(urlFor(SOURCE)).toBeNull();
  });
});

describe("with a Sanity project configured", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "testproject";
    process.env.NEXT_PUBLIC_SANITY_DATASET = "production";
  });

  it("builds a CDN URL honouring the requested width and automatic format", async () => {
    const { sanityImageUrl } = await loadFresh();
    const url = sanityImageUrl(SOURCE, { width: 1600 });

    expect(url).toContain("cdn.sanity.io/images/testproject/production/");
    expect(url).toContain("w=1600");
    expect(url).toContain("auto=format");
  });

  it("still returns undefined for a missing source", async () => {
    const { sanityImageUrl } = await loadFresh();

    expect(sanityImageUrl(null)).toBeUndefined();
    expect(sanityImageUrl(undefined)).toBeUndefined();
  });
});
