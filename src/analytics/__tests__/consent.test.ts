import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  closeAnalyticsPreferences,
  getAnalyticsConsentSnapshot,
  getServerAnalyticsConsentSnapshot,
  hydrateAnalyticsConsent,
  isAnalyticsAllowed,
  openAnalyticsPreferences,
  parseConsentValue,
  readStoredConsent,
  resetAnalyticsConsentForTests,
  setAnalyticsConsent,
  subscribeToAnalyticsConsent,
} from "../consent";

/** A minimal localStorage stand-in, so persistence can be asserted in Node. */
function fakeStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  };
}

function withStorage(initial: Record<string, string> = {}) {
  const fake = fakeStorage(initial);
  vi.stubGlobal("window", { localStorage: fake.localStorage });
  return fake;
}

beforeEach(() => resetAnalyticsConsentForTests());

afterEach(() => {
  resetAnalyticsConsentForTests();
  vi.unstubAllGlobals();
});

describe("the three states", () => {
  it("starts unset, on the server and before hydration", () => {
    expect(getServerAnalyticsConsentSnapshot().state).toBe("unset");
    expect(getAnalyticsConsentSnapshot().state).toBe("unset");
  });

  it("treats unset and essential-only as 'not allowed'", () => {
    expect(isAnalyticsAllowed("unset")).toBe(false);
    expect(isAnalyticsAllowed("essential")).toBe(false);
    expect(isAnalyticsAllowed("allowed")).toBe(true);
  });

  it.each([
    ["allowed", "allowed"],
    ["essential", "essential"],
    ["yes", "unset"],
    ["true", "unset"],
    ["", "unset"],
  ])("parses %j as %s", (raw, expected) => {
    expect(parseConsentValue(raw)).toBe(expected);
  });

  it("treats a missing or corrupt stored value as no choice made", () => {
    expect(parseConsentValue(null)).toBe("unset");
    expect(parseConsentValue(undefined)).toBe("unset");
    expect(parseConsentValue("{\"state\":\"allowed\"}")).toBe("unset");
  });
});

describe("persistence", () => {
  it("writes only the choice, under one namespaced key", () => {
    const fake = withStorage();

    setAnalyticsConsent("allowed");

    expect([...fake.store.keys()]).toEqual([ANALYTICS_CONSENT_STORAGE_KEY]);
    expect(fake.store.get(ANALYTICS_CONSENT_STORAGE_KEY)).toBe("allowed");
  });

  it("stores no identifier, timestamp, or anything else about the visitor", () => {
    const fake = withStorage();
    setAnalyticsConsent("essential");

    const written = JSON.stringify([...fake.store.entries()]);
    expect(written).toBe(`[["${ANALYTICS_CONSENT_STORAGE_KEY}","essential"]]`);
  });

  it("restores a previous choice on the next visit", () => {
    withStorage({ [ANALYTICS_CONSENT_STORAGE_KEY]: "allowed" });

    expect(readStoredConsent()).toBe("allowed");
    hydrateAnalyticsConsent();
    expect(getAnalyticsConsentSnapshot().state).toBe("allowed");
  });

  it("restores a decline as a decline, not as an unanswered prompt", () => {
    withStorage({ [ANALYTICS_CONSENT_STORAGE_KEY]: "essential" });
    hydrateAnalyticsConsent();

    expect(getAnalyticsConsentSnapshot().state).toBe("essential");
    // The banner keys off `unset`, so a returning decliner is not re-prompted.
    expect(getAnalyticsConsentSnapshot().state).not.toBe("unset");
  });

  it("hydrates at most once", () => {
    const fake = withStorage({ [ANALYTICS_CONSENT_STORAGE_KEY]: "allowed" });
    hydrateAnalyticsConsent();
    fake.store.set(ANALYTICS_CONSENT_STORAGE_KEY, "essential");
    hydrateAnalyticsConsent();

    expect(getAnalyticsConsentSnapshot().state).toBe("allowed");
  });
});

describe("storage being unavailable never breaks anything", () => {
  it("reads as unset when localStorage throws", () => {
    vi.stubGlobal("window", {
      get localStorage(): never {
        throw new Error("blocked");
      },
    });

    expect(() => readStoredConsent()).not.toThrow();
    expect(readStoredConsent()).toBe("unset");
  });

  it("still applies a choice for this page when the write throws", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error("quota");
        },
      },
    });

    expect(() => setAnalyticsConsent("allowed")).not.toThrow();
    expect(getAnalyticsConsentSnapshot().state).toBe("allowed");
  });

  it("reads as unset with no window at all", () => {
    expect(readStoredConsent()).toBe("unset");
  });
});

describe("subscribers", () => {
  it("notifies on a choice", () => {
    withStorage();
    const seen: string[] = [];
    subscribeToAnalyticsConsent(() => seen.push(getAnalyticsConsentSnapshot().state));

    setAnalyticsConsent("allowed");
    setAnalyticsConsent("essential");

    expect(seen).toEqual(["allowed", "essential"]);
  });

  it("does not notify when nothing changed", () => {
    withStorage();
    setAnalyticsConsent("allowed");

    let calls = 0;
    subscribeToAnalyticsConsent(() => (calls += 1));
    setAnalyticsConsent("allowed");

    expect(calls).toBe(0);
  });

  it("stops notifying after unsubscribe", () => {
    withStorage();
    let calls = 0;
    const unsubscribe = subscribeToAnalyticsConsent(() => (calls += 1));
    unsubscribe();
    setAnalyticsConsent("allowed");

    expect(calls).toBe(0);
  });
});

describe("reopening preferences", () => {
  it("opens and closes without changing the recorded choice", () => {
    withStorage();
    setAnalyticsConsent("essential");

    openAnalyticsPreferences();
    expect(getAnalyticsConsentSnapshot()).toEqual({ state: "essential", preferencesOpen: true });

    closeAnalyticsPreferences();
    expect(getAnalyticsConsentSnapshot()).toEqual({ state: "essential", preferencesOpen: false });
  });

  it("closes itself once a new choice is made", () => {
    withStorage();
    openAnalyticsPreferences();
    setAnalyticsConsent("allowed");

    expect(getAnalyticsConsentSnapshot().preferencesOpen).toBe(false);
  });

  it("lets a visitor change their mind in both directions", () => {
    const fake = withStorage();

    setAnalyticsConsent("allowed");
    expect(isAnalyticsAllowed(getAnalyticsConsentSnapshot().state)).toBe(true);

    openAnalyticsPreferences();
    setAnalyticsConsent("essential");
    expect(isAnalyticsAllowed(getAnalyticsConsentSnapshot().state)).toBe(false);
    expect(fake.store.get(ANALYTICS_CONSENT_STORAGE_KEY)).toBe("essential");

    openAnalyticsPreferences();
    setAnalyticsConsent("allowed");
    expect(isAnalyticsAllowed(getAnalyticsConsentSnapshot().state)).toBe(true);
  });
});
