import { describe, expect, it } from "vitest";
import {
  denyGoogleAnalyticsStorage,
  googleTagSrc,
  initializeGoogleAnalytics,
  sendGoogleAnalyticsEvent,
  sendGoogleAnalyticsPageView,
  type GtagWindow,
} from "../google-gtag";

const MEASUREMENT_ID = "G-ABC1234567";

/** A window stand-in that records every gtag command as a plain array. */
function recordingWindow(origin = "https://beeka.example.com") {
  const commands: unknown[][] = [];
  const target: GtagWindow = {
    location: { origin },
    gtag: (...args: unknown[]) => void commands.push(args),
  };
  return { target, commands };
}

function commandsOfType(commands: unknown[][], type: string) {
  return commands.filter((command) => command[0] === type);
}

describe("initialisation", () => {
  it("installs a dataLayer-backed gtag queue when none exists", () => {
    const target: GtagWindow = {};
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    expect(Array.isArray(target.dataLayer)).toBe(true);
    expect(typeof target.gtag).toBe("function");
    expect(target.dataLayer!.length).toBeGreaterThan(0);
  });

  it("denies every storage type before granting analytics storage", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    const [defaults, update] = commandsOfType(commands, "consent");

    expect(defaults).toEqual([
      "consent",
      "default",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
    expect(update).toEqual(["consent", "update", { analytics_storage: "granted" }]);
  });

  it("never grants an advertising storage type", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    for (const command of commandsOfType(commands, "consent")) {
      const settings = command[2] as Record<string, string>;
      for (const key of ["ad_storage", "ad_user_data", "ad_personalization"]) {
        expect(settings[key] ?? "denied").toBe("denied");
      }
    }
  });

  it("switches off Google Signals and ad personalization in the config", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    const [config] = commandsOfType(commands, "config");

    expect(config[1]).toBe(MEASUREMENT_ID);
    expect(config[2]).toEqual({
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  });

  it("sends no user identifier, user properties, or user-provided data", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    const serialized = JSON.stringify(commands);
    // Quoted, so `ad_user_data: "denied"` — which is a *denial*, and required —
    // is not mistaken for a user-provided-data field being sent.
    for (const forbidden of [
      '"user_id"',
      '"user_data"',
      '"user_properties"',
      '"email"',
      '"phone_number"',
      '"address"',
      '"client_id"',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it("configures the property once, however many times it is called", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    expect(commandsOfType(commands, "config")).toHaveLength(1);
    expect(commandsOfType(commands, "consent")).toHaveLength(2);
  });
});

describe("withdrawing consent", () => {
  it("denies analytics storage on an already-loaded tag", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    denyGoogleAnalyticsStorage(target);

    expect(commands.at(-1)).toEqual([
      "consent",
      "update",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
  });

  it("does nothing when the tag was never loaded", () => {
    const target: GtagWindow = {};
    expect(() => denyGoogleAnalyticsStorage(target)).not.toThrow();
    expect(target.dataLayer).toBeUndefined();
  });
});

describe("page views", () => {
  it("sends a bare pathname and an origin-plus-path location", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    expect(sendGoogleAnalyticsPageView(target, "/albums/the-long-room")).toBe(true);

    expect(commands.at(-1)).toEqual([
      "event",
      "page_view",
      {
        page_path: "/albums/the-long-room",
        page_location: "https://beeka.example.com/albums/the-long-room",
      },
    ]);
  });

  it("strips a query string from both fields", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    sendGoogleAnalyticsPageView(target, "/albums/the-long-room?checkout=cancelled");

    expect(JSON.stringify(commands.at(-1))).not.toContain("checkout=cancelled");
    expect(JSON.stringify(commands.at(-1))).not.toContain("?");
  });

  it("sends nothing at all for an excluded path", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    const before = commands.length;

    expect(sendGoogleAnalyticsPageView(target, "/purchase/success?session_id=cs_test_a1")).toBe(
      false,
    );
    expect(commands).toHaveLength(before);
    expect(JSON.stringify(commands)).not.toContain("cs_test");
  });

  it("does nothing when the tag is not loaded", () => {
    const target: GtagWindow = {};
    expect(sendGoogleAnalyticsPageView(target, "/albums")).toBe(false);
  });
});

describe("custom events", () => {
  it("forwards the sanitized payload and adds nothing to it", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);

    sendGoogleAnalyticsEvent(target, {
      name: "track_checkout_started",
      props: { albumSlug: "the-long-room", selectedTrackCount: 2 },
    });

    expect(commands.at(-1)).toEqual([
      "event",
      "track_checkout_started",
      { albumSlug: "the-long-room", selectedTrackCount: 2 },
    ]);
  });

  it("sends no ecommerce parameters", () => {
    const { target, commands } = recordingWindow();
    initializeGoogleAnalytics(target, MEASUREMENT_ID);
    sendGoogleAnalyticsEvent(target, {
      name: "album_checkout_started",
      props: { albumSlug: "the-long-room" },
    });

    const serialized = JSON.stringify(commands);
    for (const forbidden of ["transaction_id", '"value"', '"currency"', '"items"']) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe("the tag URL", () => {
  it("carries the measurement ID and no other parameter", () => {
    expect(googleTagSrc(MEASUREMENT_ID)).toBe(
      "https://www.googletagmanager.com/gtag/js?id=G-ABC1234567",
    );
  });

  it("loads from Google's tag host, not from Tag Manager containers", () => {
    expect(googleTagSrc(MEASUREMENT_ID)).not.toContain("gtm.js");
  });
});
