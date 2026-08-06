import { describe, expect, it } from "vitest";
import {
  albumSitemapPaths,
  findPublicRoute,
  isIndexablePath,
  isValidAlbumSlug,
  NON_PUBLIC_PATH_PREFIXES,
  PUBLIC_ROUTES,
} from "../routes";

describe("PUBLIC_ROUTES", () => {
  it("lists every fixed public page exactly once", () => {
    const paths = PUBLIC_ROUTES.map((route) => route.path);

    expect(paths).toEqual([
      "/",
      "/albums",
      "/about",
      "/across-the-years",
      "/gallery",
      "/press",
      "/contact",
    ]);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("contains no non-public route", () => {
    for (const route of PUBLIC_ROUTES) {
      expect(isIndexablePath(route.path)).toBe(true);
    }
  });

  it("never bakes the site name into a route title", () => {
    for (const route of PUBLIC_ROUTES) {
      expect(route.title).not.toMatch(/beeka/i);
      expect(route.title).not.toContain("|");
    }
  });

  it("marks only the home page as using the site's default title", () => {
    const usingDefault = PUBLIC_ROUTES.filter((route) => route.usesSiteDefaultTitle);
    expect(usingDefault.map((route) => route.path)).toEqual(["/"]);
  });
});

describe("isIndexablePath", () => {
  it("excludes the Checkout return page", () => {
    expect(isIndexablePath("/purchase/success")).toBe(false);
    expect(isIndexablePath("/purchase")).toBe(false);
  });

  it("excludes Studio", () => {
    expect(isIndexablePath("/studio")).toBe(false);
    expect(isIndexablePath("/studio/structure/album")).toBe(false);
  });

  it("excludes the design-system page", () => {
    expect(isIndexablePath("/design-system")).toBe(false);
  });

  it("excludes API routes", () => {
    for (const path of ["/api", "/api/checkout", "/api/download", "/api/contact", "/api/stripe/webhook"]) {
      expect(isIndexablePath(path)).toBe(false);
    }
  });

  it("does not exclude a public route that merely shares a prefix string", () => {
    // "/apiary" starts with "/api" as a *string* but is a different segment.
    expect(isIndexablePath("/apiary")).toBe(true);
    expect(isIndexablePath("/design-systems-we-love")).toBe(true);
  });

  it("normalizes before matching, so a trailing slash cannot bypass the check", () => {
    expect(isIndexablePath("/studio/")).toBe(false);
    expect(isIndexablePath("//purchase//success")).toBe(false);
    expect(isIndexablePath("/purchase/success?session_id=cs_test_123")).toBe(false);
  });

  it("allows the public routes", () => {
    for (const path of ["/", "/albums", "/albums/two-rivers", "/about", "/gallery"]) {
      expect(isIndexablePath(path)).toBe(true);
    }
  });
});

describe("NON_PUBLIC_PATH_PREFIXES", () => {
  it("covers every route group that must never be indexed", () => {
    expect([...NON_PUBLIC_PATH_PREFIXES].sort()).toEqual([
      "/api",
      "/design-system",
      "/purchase",
      "/studio",
    ]);
  });
});

describe("isValidAlbumSlug", () => {
  it("accepts ordinary kebab-case slugs", () => {
    for (const slug of ["two-rivers", "the-long-room", "album2", "a"]) {
      expect(isValidAlbumSlug(slug)).toBe(true);
    }
  });

  it("rejects anything that could escape or break the /albums/ namespace", () => {
    for (const slug of [
      "",
      "  ",
      "with space",
      "../admin",
      "a/b",
      "https://evil.example.com",
      "slug?query=1",
      "slug#hash",
      "-leading",
      "trailing-",
      "double--dash",
      "hasü",
    ]) {
      expect(isValidAlbumSlug(slug)).toBe(false);
    }
  });

  it("rejects non-strings", () => {
    for (const value of [null, undefined, 42, {}, []]) {
      expect(isValidAlbumSlug(value)).toBe(false);
    }
  });
});

describe("albumSitemapPaths", () => {
  it("maps valid slugs to album paths in order", () => {
    expect(albumSitemapPaths(["two-rivers", "salt-and-cedar"])).toEqual([
      "/albums/two-rivers",
      "/albums/salt-and-cedar",
    ]);
  });

  it("removes duplicates, which occur when Sanity and the fallback agree", () => {
    expect(albumSitemapPaths(["two-rivers", "two-rivers", "salt-and-cedar"])).toEqual([
      "/albums/two-rivers",
      "/albums/salt-and-cedar",
    ]);
  });

  it("drops invalid and empty slugs instead of encoding them into plausible URLs", () => {
    expect(albumSitemapPaths(["two-rivers", null, "", "a/b", undefined, 7])).toEqual([
      "/albums/two-rivers",
    ]);
  });

  it("returns an empty list for an empty source", () => {
    expect(albumSitemapPaths([])).toEqual([]);
  });
});

describe("findPublicRoute", () => {
  it("finds a route regardless of trailing slash", () => {
    expect(findPublicRoute("/gallery")?.title).toBe("Gallery");
    expect(findPublicRoute("/gallery/")?.title).toBe("Gallery");
  });

  it("returns undefined for routes outside the registry", () => {
    expect(findPublicRoute("/albums/two-rivers")).toBeUndefined();
    expect(findPublicRoute("/purchase/success")).toBeUndefined();
    expect(findPublicRoute("/studio")).toBeUndefined();
  });
});
