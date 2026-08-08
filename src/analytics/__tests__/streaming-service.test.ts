import { describe, expect, it } from "vitest";
import { sanitizeAnalyticsEvent } from "../events";
import { classifyStreamingService, STREAMING_SERVICES } from "../streaming-service";

describe("classification by host", () => {
  it.each([
    ["https://open.spotify.com/album/1a2b3c", "spotify"],
    ["https://music.apple.com/us/album/the-long-room/123", "appleMusic"],
    ["https://itunes.apple.com/us/album/123", "appleMusic"],
    ["https://beeka.bandcamp.com/album/the-long-room", "bandcamp"],
    ["https://music.youtube.com/playlist?list=abc", "youtubeMusic"],
    ["https://www.youtube.com/watch?v=abc", "youtubeMusic"],
    ["https://youtu.be/abc", "youtubeMusic"],
    ["https://music.amazon.com/albums/B0ABCDEF", "amazonMusic"],
    ["https://soundcloud.com/beeka/the-long-room", "soundcloud"],
  ])("maps %s to %s", (href, expected) => {
    expect(classifyStreamingService({ href, label: "Listen" })).toBe(expected);
  });

  it("ignores a www prefix", () => {
    expect(classifyStreamingService({ href: "https://www.spotify.com/x", label: "" })).toBe(
      "spotify",
    );
  });
});

describe("classification by label", () => {
  it("falls back to the label when the host is unrecognised", () => {
    expect(
      classifyStreamingService({ href: "https://lnk.to/abc", label: "Spotify" }),
    ).toBe("spotify");
    expect(
      classifyStreamingService({ href: "https://ffm.to/abc", label: "Apple Music" }),
    ).toBe("appleMusic");
  });

  it("prefers the host over the label when both are known", () => {
    expect(
      classifyStreamingService({ href: "https://open.spotify.com/x", label: "Bandcamp" }),
    ).toBe("spotify");
  });
});

describe("everything else is 'other'", () => {
  it.each([
    ["an unknown service", "https://tidal.com/album/1", "Tidal"],
    ["a link shortener with no hint", "https://lnk.to/abc", "Listen"],
    ["a missing href", null, "Listen"],
    ["a missing label", "https://example.com", null],
    ["a relative path", "/albums", ""],
    ["a javascript URL", "javascript:alert(1)", ""],
  ])("maps %s to other", (_label, href, label) => {
    expect(classifyStreamingService({ href, label })).toBe("other");
  });

  it("never returns a value outside the enum", () => {
    const inputs = [
      { href: "https://open.spotify.com/x", label: "Spotify" },
      { href: "https://tidal.com/x", label: "Tidal" },
      { href: null, label: null },
    ];

    for (const input of inputs) {
      expect(STREAMING_SERVICES).toContain(classifyStreamingService(input));
    }
  });
});

describe("no outbound URL can reach an event", () => {
  it("produces a value the event contract accepts", () => {
    const service = classifyStreamingService({
      href: "https://open.spotify.com/album/1?si=tracking-parameter",
      label: "Spotify",
    });

    const event = sanitizeAnalyticsEvent("outbound_streaming_clicked", { service });

    expect(event).toEqual({ name: "outbound_streaming_clicked", props: { service: "spotify" } });
    expect(JSON.stringify(event)).not.toContain("si=");
    expect(JSON.stringify(event)).not.toContain("spotify.com");
  });

  it("cannot carry the URL itself", () => {
    expect(
      sanitizeAnalyticsEvent("outbound_streaming_clicked", {
        service: "https://open.spotify.com/album/1",
      }),
    ).toBeNull();
  });
});
