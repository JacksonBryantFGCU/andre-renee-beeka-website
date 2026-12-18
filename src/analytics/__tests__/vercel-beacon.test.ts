import { describe, expect, it } from "vitest";
import {
  ensureVercelQueue,
  sendVercelEvent,
  VERCEL_SPEED_INSIGHTS_SRC,
  VERCEL_WEB_ANALYTICS_SRC,
  type VercelBeaconWindow,
} from "../vercel-beacon";

describe("first-party endpoints", () => {
  it("uses same-origin paths for both clients", () => {
    expect(VERCEL_WEB_ANALYTICS_SRC).toBe("/_vercel/insights/script.js");
    expect(VERCEL_SPEED_INSIGHTS_SRC).toBe("/_vercel/speed-insights/script.js");
  });

  it("names no external host, so no CSP host is needed", () => {
    for (const src of [VERCEL_WEB_ANALYTICS_SRC, VERCEL_SPEED_INSIGHTS_SRC]) {
      expect(src.startsWith("/")).toBe(true);
      expect(src).not.toContain("://");
    }
  });
});

describe("the queue shim", () => {
  it("installs a queueing function when the script has not loaded", () => {
    const target: VercelBeaconWindow = {};
    ensureVercelQueue(target);

    expect(typeof target.va).toBe("function");
    target.va!("event", { name: "test" });
    expect(target.vaq).toEqual([["event", { name: "test" }]]);
  });

  it("does not replace the real client once it has loaded", () => {
    const calls: unknown[][] = [];
    const target: VercelBeaconWindow = { va: (...args) => void calls.push(args) };

    ensureVercelQueue(target);
    target.va!("event", { name: "test" });

    expect(calls).toEqual([["event", { name: "test" }]]);
    expect(target.vaq).toBeUndefined();
  });
});

describe("custom events", () => {
  it("sends the event name and the sanitized payload, unchanged", () => {
    const calls: unknown[][] = [];
    const target: VercelBeaconWindow = { va: (...args) => void calls.push(args) };

    sendVercelEvent(target, {
      name: "track_checkout_started",
      props: { albumSlug: "the-long-room", selectedTrackCount: 2 },
    });

    expect(calls).toEqual([
      [
        "event",
        { name: "track_checkout_started", data: { albumSlug: "the-long-room", selectedTrackCount: 2 } },
      ],
    ]);
  });

  it("adds nothing of its own to the payload", () => {
    const calls: unknown[][] = [];
    const target: VercelBeaconWindow = { va: (...args) => void calls.push(args) };

    sendVercelEvent(target, {
      name: "album_checkout_started",
      props: { albumSlug: "the-long-room" },
    });

    const payload = (calls[0][1] as { data: Record<string, unknown> }).data;
    expect(Object.keys(payload)).toEqual(["albumSlug"]);
  });

  it("does nothing when Vercel Analytics is not present on the page", () => {
    const target: VercelBeaconWindow = {};
    expect(() =>
      sendVercelEvent(target, {
        name: "album_checkout_started",
        props: { albumSlug: "the-long-room" },
      }),
    ).not.toThrow();
  });
});
