import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SanitizedAnalyticsEvent } from "../events";
import {
  analyticsDispatcherCount,
  clearAnalyticsDispatchers,
  registerAnalyticsDispatcher,
  trackAnalyticsEvent,
} from "../track";

/**
 * `track.ts` reads `window.location.pathname` to re-check the route exclusion
 * at dispatch time. Node has no `window`, so each test declares which page the
 * visitor is notionally on.
 */
function onPage(pathname: string) {
  vi.stubGlobal("window", { location: { pathname } });
}

let received: SanitizedAnalyticsEvent[];

beforeEach(() => {
  clearAnalyticsDispatchers();
  received = [];
  onPage("/albums/the-long-room");
});

afterEach(() => {
  clearAnalyticsDispatchers();
  vi.unstubAllGlobals();
});

function collect(key = "test") {
  return registerAnalyticsDispatcher(key, (event) => received.push(event));
}

describe("with no providers", () => {
  it("does nothing and does not throw", () => {
    expect(() =>
      trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" }),
    ).not.toThrow();
    expect(analyticsDispatcherCount()).toBe(0);
  });
});

describe("dispatch", () => {
  it("delivers an approved event to every registered provider", () => {
    const other: SanitizedAnalyticsEvent[] = [];
    collect("vercel");
    registerAnalyticsDispatcher("google", (event) => other.push(event));

    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });

    expect(received).toEqual([
      { name: "album_checkout_started", props: { albumSlug: "the-long-room" } },
    ]);
    expect(other).toEqual(received);
  });

  it("stops delivering after a provider unregisters", () => {
    const unregister = collect();
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });
    unregister();
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "across-the-years" });

    expect(received).toHaveLength(1);
    expect(analyticsDispatcherCount()).toBe(0);
  });

  it("replaces rather than duplicates a re-registered provider", () => {
    collect("google");
    collect("google");

    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });

    expect(analyticsDispatcherCount()).toBe(1);
    expect(received).toHaveLength(1);
  });

  it("queues nothing — an event fired before a provider registers is dropped", () => {
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });
    collect();
    expect(received).toEqual([]);
  });
});

describe("validation is enforced at dispatch time", () => {
  beforeEach(() => collect());

  it("drops an unapproved event", () => {
    // @ts-expect-error — the compiler rejects this too; the runtime must as well.
    trackAnalyticsEvent("purchase", { value: 42 });
    expect(received).toEqual([]);
  });

  it("drops an undeclared property but keeps the event", () => {
    trackAnalyticsEvent("paid_download_requested", {
      purchaseType: "album",
      // @ts-expect-error — not part of the contract.
      sessionId: "cs_test_a1b2c3",
    });

    expect(received).toEqual([{ name: "paid_download_requested", props: { purchaseType: "album" } }]);
    expect(JSON.stringify(received)).not.toContain("cs_test");
  });

  it("drops an event carrying a sensitive value in an approved property", () => {
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "cs_test_a1b2c3d4" });
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "visitor@example.com" });
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "albums/the-long-room/x.zip" });

    expect(received).toEqual([]);
  });
});

describe("excluded routes", () => {
  it.each(["/purchase/success", "/purchase", "/studio", "/design-system"])(
    "dispatches nothing from %s even with a provider registered",
    (pathname) => {
      collect();
      onPage(pathname);

      trackAnalyticsEvent("paid_download_requested", { purchaseType: "album" });
      trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });

      expect(received).toEqual([]);
    },
  );

  it("resumes dispatching after navigating back to a public route", () => {
    collect();
    onPage("/purchase/success");
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });
    onPage("/albums/the-long-room");
    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });

    expect(received).toHaveLength(1);
  });
});

describe("analytics failures never reach the product", () => {
  it("does not throw when a provider throws", () => {
    registerAnalyticsDispatcher("broken", () => {
      throw new Error("provider exploded");
    });

    expect(() =>
      trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" }),
    ).not.toThrow();
  });

  it("still delivers to healthy providers when one throws", () => {
    registerAnalyticsDispatcher("broken", () => {
      throw new Error("provider exploded");
    });
    collect("healthy");

    trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" });

    expect(received).toHaveLength(1);
  });

  it("does not throw when the payload's getters throw", () => {
    collect();
    const hostile = {
      get albumSlug(): string {
        throw new Error("boom");
      },
    };

    expect(() =>
      // Deliberately hostile input: the getter throws when read.
      trackAnalyticsEvent("album_checkout_started", hostile),
    ).not.toThrow();
    expect(received).toEqual([]);
  });

  it("does not throw when there is no window at all", () => {
    collect();
    vi.stubGlobal("window", undefined);

    expect(() =>
      trackAnalyticsEvent("album_checkout_started", { albumSlug: "the-long-room" }),
    ).not.toThrow();
  });
});
