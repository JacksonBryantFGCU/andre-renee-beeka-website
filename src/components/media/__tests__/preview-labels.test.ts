import { describe, expect, it } from "vitest";
import { formatTime, previewButtonLabel, previewStatusMessage, seekValueText } from "../preview-labels";

describe("formatTime", () => {
  it("formats m:ss", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(9)).toBe("0:09");
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(600)).toBe("10:00");
  });

  it("shows placeholder dashes when the time is unknown", () => {
    expect(formatTime(Number.NaN)).toBe("--:--");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("--:--");
    expect(formatTime(-1)).toBe("--:--");
  });
});

describe("previewButtonLabel", () => {
  it("always names the track", () => {
    expect(previewButtonLabel("Salt Air", { playable: true, playing: false })).toBe(
      "Play preview of Salt Air",
    );
    expect(previewButtonLabel("Salt Air", { playable: true, playing: true })).toBe(
      "Pause preview of Salt Air",
    );
  });

  it("says unavailable rather than describing an impossible action", () => {
    const label = previewButtonLabel("Salt Air", { playable: false, playing: false });

    expect(label).toBe("Preview of Salt Air is not yet available");
    expect(label).not.toMatch(/^Play/);
  });
});

describe("previewStatusMessage", () => {
  it("reports a missing source as unavailable, not as an error", () => {
    const message = previewStatusMessage("idle", false);

    expect(message).toBe("Preview not yet available for this track");
    expect(message.toLowerCase()).not.toContain("error");
  });

  it("is silent while idle, playing or paused", () => {
    expect(previewStatusMessage("idle", true)).toBe("");
    expect(previewStatusMessage("playing", true)).toBe("");
    expect(previewStatusMessage("paused", true)).toBe("");
  });

  it("announces loading and ended", () => {
    expect(previewStatusMessage("loading", true)).toBe("Loading preview…");
    expect(previewStatusMessage("ended", true)).toBe("Preview ended");
  });

  it("offers a recovery route on error without exposing raw details", () => {
    const message = previewStatusMessage("error", true);

    expect(message).toContain("try again");
    expect(message).not.toMatch(/http|MEDIA_ERR|undefined|NotSupported/);
  });
});

describe("seekValueText", () => {
  it("describes the position within the clip", () => {
    expect(seekValueText(30, 90, true)).toBe("0:30 of 1:30");
  });

  it("says unavailable when there is nothing to seek", () => {
    expect(seekValueText(0, 0, false)).toBe("Preview unavailable");
  });
});
