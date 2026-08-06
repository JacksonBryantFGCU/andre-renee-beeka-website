import { describe, expect, it } from "vitest";
import type { Track } from "@/data/types";
import { resolveFeaturedPreviewTrackId } from "../preview";

function track(id: string, previewUrl: string | null): Track {
  return {
    id,
    number: id.replace(/\D/g, "").padStart(2, "0"),
    title: `Track ${id}`,
    duration: "3:00",
    hasPreview: previewUrl !== null,
    previewUrl,
  };
}

const CLIP = "https://cdn.sanity.io/files/x/y/clip.mp3";

describe("resolveFeaturedPreviewTrackId", () => {
  it("honours the editor's explicit choice", () => {
    const tracks = [track("t1", CLIP), track("t2", CLIP), track("t3", CLIP)];

    expect(resolveFeaturedPreviewTrackId(tracks, "t2")).toBe("t2");
  });

  it("falls back to the lowest-numbered playable track when none is chosen", () => {
    const tracks = [track("t1", null), track("t2", CLIP), track("t3", CLIP)];

    expect(resolveFeaturedPreviewTrackId(tracks, undefined)).toBe("t2");
  });

  it("falls back when the chosen track has no usable source", () => {
    const tracks = [track("t1", null), track("t2", null), track("t3", CLIP)];

    expect(resolveFeaturedPreviewTrackId(tracks, "t1")).toBe("t3");
  });

  it("falls back when the chosen id matches no track at all", () => {
    const tracks = [track("t1", CLIP)];

    expect(resolveFeaturedPreviewTrackId(tracks, "does-not-exist")).toBe("t1");
  });

  it("returns undefined when nothing on the album is playable", () => {
    const tracks = [track("t1", null), track("t2", null)];

    expect(resolveFeaturedPreviewTrackId(tracks, "t1")).toBeUndefined();
    expect(resolveFeaturedPreviewTrackId([], undefined)).toBeUndefined();
  });

  it("is stable — the same input always yields the same track", () => {
    const tracks = [track("t1", null), track("t2", CLIP), track("t3", CLIP)];

    const first = resolveFeaturedPreviewTrackId(tracks, undefined);
    const second = resolveFeaturedPreviewTrackId([...tracks], undefined);

    expect(first).toBe(second);
  });
});
