import { describe, expect, it } from "vitest";
import { audioExtensionOf, resolvePreview, safePublicAudioUrl } from "../preview";

const SANITY_FILE = "https://cdn.sanity.io/files/abc/production/deadbeef.mp3";

describe("safePublicAudioUrl", () => {
  it("accepts absolute http and https URLs", () => {
    expect(safePublicAudioUrl(SANITY_FILE)).toBe(SANITY_FILE);
    expect(safePublicAudioUrl("http://example.com/clip.mp3")).toBe("http://example.com/clip.mp3");
  });

  it("accepts root-relative paths but not protocol-relative ones", () => {
    expect(safePublicAudioUrl("/audio/previews/clip.mp3")).toBe("/audio/previews/clip.mp3");
    expect(safePublicAudioUrl("//evil.example.com/clip.mp3")).toBeNull();
  });

  it("refuses schemes that are not http(s)", () => {
    expect(safePublicAudioUrl("javascript:alert(1)")).toBeNull();
    expect(safePublicAudioUrl("data:audio/mp3;base64,AAAA")).toBeNull();
    expect(safePublicAudioUrl("blob:https://example.com/abc")).toBeNull();
    expect(safePublicAudioUrl("file:///etc/passwd")).toBeNull();
  });

  it("refuses unparseable, empty and non-string values", () => {
    expect(safePublicAudioUrl("not a url")).toBeNull();
    expect(safePublicAudioUrl("   ")).toBeNull();
    expect(safePublicAudioUrl(undefined)).toBeNull();
    expect(safePublicAudioUrl(null)).toBeNull();
    expect(safePublicAudioUrl(42)).toBeNull();
  });
});

describe("audioExtensionOf", () => {
  it("reads the extension past a query string", () => {
    expect(audioExtensionOf("https://cdn.sanity.io/files/a/b/c.MP3?dl=1")).toBe("mp3");
  });

  it("returns null when there is no extension", () => {
    expect(audioExtensionOf("https://example.com/stream/track")).toBeNull();
  });
});

describe("resolvePreview", () => {
  it("treats a disabled preview as unplayable even when a source exists", () => {
    const preview = resolvePreview({ previewEnabled: false, previewFileUrl: SANITY_FILE });

    expect(preview.url).toBeNull();
    expect(preview.sourceType).toBe("none");
    expect(preview.enabled).toBe(false);
    expect(preview.issues).toContain("source-without-enable");
  });

  it("treats enabled-without-source as unplayable, not an error", () => {
    const preview = resolvePreview({ previewEnabled: true });

    expect(preview.enabled).toBe(true);
    expect(preview.url).toBeNull();
    expect(preview.sourceType).toBe("none");
    expect(preview.issues).toEqual(["enabled-without-source"]);
  });

  it("uses a Sanity file source", () => {
    const preview = resolvePreview({ previewEnabled: true, previewFileUrl: SANITY_FILE });

    expect(preview.url).toBe(SANITY_FILE);
    expect(preview.sourceType).toBe("sanityFile");
    expect(preview.issues).toEqual([]);
  });

  it("uses a valid external source when there is no file", () => {
    const preview = resolvePreview({
      previewEnabled: true,
      previewExternalUrl: "https://example.com/clip.mp3",
    });

    expect(preview.url).toBe("https://example.com/clip.mp3");
    expect(preview.sourceType).toBe("external");
  });

  it("refuses an unsafe external URL and stays unplayable", () => {
    const preview = resolvePreview({
      previewEnabled: true,
      previewExternalUrl: "javascript:alert(1)",
    });

    expect(preview.url).toBeNull();
    expect(preview.sourceType).toBe("none");
    expect(preview.issues).toContain("unsafe-external-url");
    expect(preview.issues).toContain("enabled-without-source");
  });

  it("prefers the file and flags duplicate sources when both are set", () => {
    const preview = resolvePreview({
      previewEnabled: true,
      previewFileUrl: SANITY_FILE,
      previewExternalUrl: "https://example.com/clip.mp3",
    });

    expect(preview.url).toBe(SANITY_FILE);
    expect(preview.sourceType).toBe("sanityFile");
    expect(preview.issues).toContain("duplicate-sources");
  });

  it("warns about a format browsers may not play", () => {
    const preview = resolvePreview({
      previewEnabled: true,
      previewFileUrl: "https://cdn.sanity.io/files/a/b/master.flac",
    });

    expect(preview.issues).toContain("unexpected-format");
    // Still playable if the browser manages it — the warning is editorial.
    expect(preview.url).toBe("https://cdn.sanity.io/files/a/b/master.flac");
  });

  it("drops a missing or implausible approximate duration", () => {
    expect(resolvePreview({ previewEnabled: true }).approxSeconds).toBeUndefined();
    expect(resolvePreview({ previewEnabled: true, previewApproxSeconds: 0 }).approxSeconds).toBeUndefined();
    expect(
      resolvePreview({ previewEnabled: true, previewApproxSeconds: Number.NaN }).approxSeconds,
    ).toBeUndefined();
    expect(resolvePreview({ previewEnabled: true, previewApproxSeconds: 45 }).approxSeconds).toBe(45);
  });

  it("defaults verification to unverified", () => {
    expect(resolvePreview({ previewEnabled: true }).verification).toBe("unverified");
    expect(resolvePreview({ previewEnabled: true, verificationStatus: "verified" }).verification).toBe("verified");
    expect(resolvePreview({ previewEnabled: true, verificationStatus: "nonsense" }).verification).toBe("unverified");
  });
});
