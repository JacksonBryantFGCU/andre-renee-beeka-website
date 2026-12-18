/**
 * Source-level guards for the analytics boundary and its instrumentation.
 *
 * These read the application's own files rather than importing them, in the
 * same spirit as `src/seo/__tests__/route-safety.test.ts`: the modules under
 * test pull in `next/navigation` and React client hooks that cannot be
 * exercised in a bare Node process, but what matters is structural — where the
 * boundary is mounted, what it is allowed to import, and which values reach an
 * event call.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../..");

function read(relativePath: string): string {
  return readFileSync(path.join(SRC, relativePath), "utf8");
}

function walk(directory: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "__tests__" || entry === "node_modules") continue;
      results.push(...walk(full));
    } else if (/\.tsx?$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

const SOURCE_FILES = walk(SRC);
const ANALYTICS_FILES = SOURCE_FILES.filter((file) =>
  file.includes(`${path.sep}analytics${path.sep}`),
);

describe("the analytics boundary", () => {
  const layout = read("app/layout.tsx");

  it("is mounted exactly once, in the root layout", () => {
    const mounts = SOURCE_FILES.filter((file) =>
      readFileSync(file, "utf8").includes("<AnalyticsProviders"),
    ).map((file) => path.relative(SRC, file).replace(/\\/g, "/"));

    expect(mounts).toEqual(["app/layout.tsx"]);
  });

  it("sits outside MotionProvider, leaving the Motion boundary untouched", () => {
    const motionClose = layout.indexOf("</MotionProvider>");
    const analyticsMount = layout.indexOf("<AnalyticsProviders");

    expect(motionClose).toBeGreaterThan(-1);
    expect(analyticsMount).toBeGreaterThan(motionClose);
  });

  it("reads the environment in the Server Component and passes a resolved object down", () => {
    expect(layout).toContain("readAnalyticsConfig()");
    expect(read("analytics/AnalyticsProviders.tsx")).toContain("config }: { config: AnalyticsConfig }");
  });

  it("keeps the environment reader out of every client module", () => {
    const clientAnalyticsFiles = ANALYTICS_FILES.filter((file) =>
      /^\s*["']use client["']/.test(readFileSync(file, "utf8")),
    );

    expect(clientAnalyticsFiles.length).toBeGreaterThan(4);
    for (const file of clientAnalyticsFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(SRC, file)).not.toContain("readAnalyticsConfig");
    }
  });
});

describe("business logic never depends on analytics", () => {
  const PRODUCT_MODULES = [
    "commerce",
    "contact",
    "content",
    "sanity",
    "server",
    "seo",
    "motion",
    "launch/content-readiness.ts",
    "launch/deployment-readiness.ts",
  ];

  it("no server, commerce, contact, content, SEO, or Motion module imports analytics", () => {
    const offenders = SOURCE_FILES.filter((file) => {
      const relative = path.relative(SRC, file).replace(/\\/g, "/");
      if (!PRODUCT_MODULES.some((prefix) => relative.startsWith(prefix))) return false;
      return /from "@\/analytics\//.test(readFileSync(file, "utf8"));
    }).map((file) => path.relative(SRC, file).replace(/\\/g, "/"));

    // Only the launch diagnostics may reach into analytics, and they do it
    // from their own dedicated module.
    expect(offenders).toEqual([]);
  });

  it("no API route imports analytics", () => {
    const offenders = SOURCE_FILES.filter(
      (file) =>
        file.includes(`${path.sep}api${path.sep}`) &&
        readFileSync(file, "utf8").includes("@/analytics/"),
    );

    expect(offenders).toEqual([]);
  });

  it("keeps analytics out of the audio engine itself", () => {
    // Instrumentation lives in the hook that observes the engine, so the
    // playback state machine is unchanged by this phase.
    expect(read("components/media/audio-engine.ts")).not.toContain("analytics");
  });
});

describe("instrumented call sites", () => {
  const CALL_SITES: Array<[string, string, string]> = [
    ["full-album checkout", "components/album/PurchasePanel.tsx", "album_checkout_started"],
    ["track checkout", "components/album/TrackSelector.tsx", "track_checkout_started"],
    ["contact delivery", "components/contact/ContactForm.tsx", "contact_form_sent"],
    ["album download", "components/purchase/DownloadAction.tsx", "paid_download_requested"],
    ["track download", "components/purchase/PurchasedTrackDownloads.tsx", "paid_download_requested"],
    ["audio preview", "components/media/useAudioPreview.ts", "audio_preview_started"],
    ["streaming link", "components/album/StreamingLink.tsx", "outbound_streaming_clicked"],
  ];

  it.each(CALL_SITES)("%s emits %s from %s", (_label, file, eventName) => {
    expect(read(file)).toContain(`trackAnalyticsEvent("${eventName}"`);
  });

  it("finds every file that emits an event, and no others", () => {
    const emitters = SOURCE_FILES.filter((file) =>
      readFileSync(file, "utf8").includes("trackAnalyticsEvent("),
    ).map((file) => path.relative(SRC, file).replace(/\\/g, "/"));

    expect(emitters.sort()).toEqual(CALL_SITES.map(([, file]) => file).sort());
  });
});

/**
 * A second, source-level pass over what call sites *attempt* to send.
 *
 * The exhaustive guarantee is `sanitizeAnalyticsEvent`, proved against hostile
 * input in `events.test.ts` — nothing sensitive can reach a provider even if a
 * call site tries. This adds the weaker but still useful property that no call
 * site in this repository tries, using the identifier names this codebase
 * actually gives its sensitive values.
 */
describe("no sensitive value is passed to an event", () => {
  const EMITTING_FILES = SOURCE_FILES.filter((file) =>
    readFileSync(file, "utf8").includes("trackAnalyticsEvent("),
  );

  /** The argument text of every `trackAnalyticsEvent(...)` call, by paren balance. */
  function eventCalls(source: string): string[] {
    const calls: string[] = [];
    const NEEDLE = "trackAnalyticsEvent(";

    for (let index = source.indexOf(NEEDLE); index !== -1; index = source.indexOf(NEEDLE, index + 1)) {
      let depth = 0;
      const start = index + NEEDLE.length;
      for (let cursor = start - 1; cursor < source.length; cursor += 1) {
        if (source[cursor] === "(") depth += 1;
        else if (source[cursor] === ")") {
          depth -= 1;
          if (depth === 0) {
            calls.push(source.slice(start, cursor));
            break;
          }
        }
      }
    }

    return calls;
  }

  it("finds the call sites it is meant to be checking", () => {
    const total = EMITTING_FILES.reduce(
      (count, file) => count + eventCalls(readFileSync(file, "utf8")).length,
      0,
    );
    expect(total).toBeGreaterThanOrEqual(7);
  });

  it.each([
    ["a session ID", /sessionId|session_id/],
    ["a Stripe identifier", /priceId|productId|prod_|\bcs_|stripe/i],
    ["an object key or signed URL", /objectKey|downloadUrl|signedUrl|presigned/i],
    ["a filename", /filename/i],
    ["a visitor's details", /values\.(name|email|message)|body\.(name|email|message)/i],
    ["a transaction amount", /amount|totalDisplay|unitAmount|currency/i],
  ])("passes no %s", (_label, pattern) => {
    for (const file of EMITTING_FILES) {
      for (const call of eventCalls(readFileSync(file, "utf8"))) {
        expect(call, `${path.relative(SRC, file)}: ${call.trim()}`).not.toMatch(pattern);
      }
    }
  });

  it("passes no outbound URL to the streaming event — only a classified service", () => {
    const [call] = eventCalls(read("components/album/StreamingLink.tsx"));

    expect(call).toContain("classifyStreamingService");
    // `href` appears only as the classifier's input, never as an event value.
    expect(call).not.toMatch(/service:\s*href/);
    expect(call.replace(/classifyStreamingService\([^)]*\)/g, "")).not.toContain("href");
  });
});

describe("commerce and contact behaviour is unchanged", () => {
  it("records the checkout event before the request and never conditions the request on it", () => {
    for (const file of ["components/album/PurchasePanel.tsx", "components/album/TrackSelector.tsx"]) {
      const source = read(file);
      const event = source.indexOf("trackAnalyticsEvent(");
      const fetchCall = source.indexOf("await fetch(");

      expect(event, file).toBeGreaterThan(-1);
      expect(event, file).toBeLessThan(fetchCall);
      // The event is a bare statement, never awaited and never branched on.
      expect(source, file).not.toContain("await trackAnalyticsEvent");
      expect(source, file).not.toContain("if (trackAnalyticsEvent");
    }
  });

  it("records a contact conversion only inside the confirmed-success branch", () => {
    const source = read("components/contact/ContactForm.tsx");
    const successBranch = source.indexOf('if (outcome.status === "success")');
    const event = source.indexOf('trackAnalyticsEvent("contact_form_sent"');
    const errorBranch = source.indexOf("} else {", successBranch);

    expect(event).toBeGreaterThan(successBranch);
    expect(event).toBeLessThan(errorBranch);
  });

  it("excludes silently-discarded spam from the contact conversion count", () => {
    expect(read("components/contact/ContactForm.tsx")).toContain(
      "isCountableContactConversion",
    );
  });

  it("does not await or block on any analytics call", () => {
    for (const file of SOURCE_FILES) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(SRC, file)).not.toContain("await trackAnalyticsEvent");
    }
  });
});

describe("no autoplay and no live payment were introduced", () => {
  it("adds no autoplay attribute anywhere", () => {
    // The attribute in either spelling — not the word, which appears in the
    // audio engine's note that it has no autoplay path.
    for (const file of SOURCE_FILES) {
      expect(readFileSync(file, "utf8"), path.relative(SRC, file)).not.toMatch(
        /autoPlay[=\s]|autoplay=/,
      );
    }
  });

  it("emits the preview event from playback state, not from a render or a hover", () => {
    const source = read("components/media/useAudioPreview.ts");

    expect(source).toContain('status !== "playing"');
    expect(source).not.toContain("onMouseEnter");
    expect(source).not.toContain("onPointerEnter");
    // Deduplicated per track, so progress updates cannot re-fire it.
    expect(source).toContain("countedTrackId");
  });
});
