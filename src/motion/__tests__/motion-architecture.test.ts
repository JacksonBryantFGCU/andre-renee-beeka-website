/**
 * Source-level guards for the motion system.
 *
 * These read the application's own files rather than importing them, in the
 * same spirit as `src/seo/__tests__/route-safety.test.ts`: what they assert is
 * structural — which bundle the site ships, which modules are allowed to reach
 * for an animation library, and which behaviours are forbidden outright.
 *
 * They deliberately do not assert how any particular component animates. A
 * test that pinned down easing curves or reveal order per component would make
 * the motion system brittle to tune, which is the opposite of the point.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../..");
const ROOT = path.resolve(SRC, "..");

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
const relative = (file: string) => path.relative(SRC, file).replace(/\\/g, "/");

function read(file: string) {
  return readFileSync(file, "utf8");
}

/**
 * Source with comments removed.
 *
 * Several of these modules explain in prose exactly which Motion features are
 * deliberately not used, so a check for a forbidden feature name has to look
 * at code rather than at the documentation that justifies the rule.
 */
function readCode(file: string) {
  return read(file)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * Files with a RUNTIME import from Motion.
 *
 * `import type` is excluded deliberately: a type-only import is erased before
 * anything is bundled, so `variants.ts` can type its objects as `Variants`
 * while staying a pure, server-safe module with no client directive.
 */
const MOTION_FILES = SOURCE_FILES.filter((file) =>
  /^import\s+(?!type\b)[^;]*from "motion\/react"/m.test(read(file)),
);

describe("bundle strategy", () => {
  it("finds the motion files it is meant to be checking", () => {
    // A refactor that renamed the import path would otherwise make every
    // assertion below vacuously pass.
    expect(MOTION_FILES.length).toBeGreaterThan(3);
  });

  it("imports Motion from one entry point only", () => {
    for (const file of MOTION_FILES) {
      const imports = read(file).match(/from "motion[^"]*"/g) ?? [];
      for (const specifier of imports) {
        expect(specifier, relative(file)).toBe('from "motion/react"');
      }
    }
  });

  it("never imports the full `motion` component factory", () => {
    // `m` plus LazyMotion is the whole bundle strategy. Importing `motion`
    // would pull the complete animation engine in alongside it — and would
    // throw at runtime anyway, because LazyMotion runs in `strict` mode.
    for (const file of MOTION_FILES) {
      const source = read(file);
      const named = source.match(/import\s*\{([^}]*)\}\s*from\s*"motion\/react"/)?.[1] ?? "";
      const bindings = named.split(",").map((binding) => binding.trim());

      expect(bindings, relative(file)).not.toContain("motion");
      expect(source, relative(file)).not.toMatch(/<motion\./);
    }
  });

  it("never loads the `domMax` feature bundle", () => {
    // `domMax` adds the layout-projection and drag engines. Nothing on the
    // site uses `layout`, `layoutId`, or drag, so loading it would be pure
    // weight — see MotionProvider, which names it in a comment explaining
    // precisely that. Only real imports and uses are forbidden here.
    for (const file of SOURCE_FILES) {
      expect(readCode(file), relative(file)).not.toMatch(/\bdomMax\b/);
    }
  });

  it("uses none of the features `domMax` exists to provide", () => {
    // If a layout or drag prop ever appears, `domAnimation` silently will not
    // drive it — so this is the assertion that keeps the two consistent.
    // Matched as JSX props on their own line — this codebase writes one prop
    // per line — so the words can still appear in prose and comments.
    for (const file of MOTION_FILES) {
      const source = readCode(file);
      expect(source, relative(file)).not.toMatch(/\blayoutId\b/);
      expect(source, relative(file)).not.toMatch(/^\s*layout(\s*=|\s*$)/m);
      expect(source, relative(file)).not.toMatch(/^\s*drag(\s*=|\s*$)/m);
    }
  });

  it("declares LazyMotion exactly once, in the shared provider", () => {
    const providers = SOURCE_FILES.filter((file) => read(file).includes("<LazyMotion"));

    expect(providers.map(relative)).toEqual(["motion/MotionProvider.tsx"]);
  });

  it("runs LazyMotion in strict mode, so a stray `motion.*` fails loudly", () => {
    const provider = read(path.join(SRC, "motion/MotionProvider.tsx"));

    expect(provider).toMatch(/<LazyMotion[^>]*strict/);
    expect(provider).toContain("domAnimation");
  });

  it("adds no animation dependency beyond `motion`", () => {
    const manifest = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const installed = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });

    for (const forbidden of [
      "gsap",
      "lenis",
      "@studio-freight/lenis",
      "locomotive-scroll",
      "smooth-scrollbar",
      "three",
      "@react-three/fiber",
      "@react-three/drei",
      "lottie-web",
      "lottie-react",
      "react-spring",
      "@react-spring/web",
      "gl-matrix",
    ]) {
      expect(installed).not.toContain(forbidden);
    }

    expect(installed).toContain("motion");
  });
});

describe("reduced motion", () => {
  const WRAPPERS = [
    "motion/Reveal.tsx",
    "motion/Stagger.tsx",
    "motion/FadeIn.tsx",
    "motion/Parallax.tsx",
    "motion/TimelineRail.tsx",
  ];

  it.each(WRAPPERS)("%s consults the user's reduced-motion setting", (file) => {
    expect(read(path.join(SRC, file))).toContain("useReducedMotion()");
  });

  it("sets the global reduced-motion policy on MotionConfig", () => {
    expect(read(path.join(SRC, "motion/MotionProvider.tsx"))).toContain(
      'reducedMotion="user"',
    );
  });

  it("keeps the CSS reduced-motion kill switch", () => {
    // Predates this phase and covers every CSS transition on the site.
    // Motion's JS-driven animations are handled separately, above.
    const css = readFileSync(path.join(SRC, "app/globals.css"), "utf8");

    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("transition-duration: 0.01ms !important");
  });

  it("drops the scroll-linked transform entirely under reduced motion", () => {
    // Not merely shortened — no transform is applied at all, so there is no
    // scroll-linked movement left to perceive.
    for (const file of ["motion/Parallax.tsx", "motion/TimelineRail.tsx"]) {
      expect(read(path.join(SRC, file)), file).toMatch(/reduced \? undefined :/);
    }
  });
});

describe("content is never hidden behind an animation", () => {
  it("forces every reveal to its final state when scripting is off", () => {
    const layout = read(path.join(SRC, "app/layout.tsx"));

    expect(layout).toContain("<noscript>");
    expect(layout).toContain("[data-reveal]");
    expect(layout).toContain("opacity:1!important");
  });

  it("marks every wrapper that starts hidden with `data-reveal`", () => {
    // The noscript rule targets this attribute, so a wrapper that starts at
    // opacity 0 without it would stay invisible with scripting off.
    for (const file of ["motion/Reveal.tsx", "motion/Stagger.tsx"]) {
      const source = read(path.join(SRC, file));
      if (!source.includes('initial="hidden"')) continue;
      expect(source, file).toContain('data-reveal=""');
    }
  });
});

describe("scrolling is never taken over", () => {
  it("registers no wheel, touchmove, or scroll listener", () => {
    for (const file of SOURCE_FILES) {
      const source = read(file);
      for (const pattern of [/addEventListener\(\s*"wheel"/, /addEventListener\(\s*"touchmove"/, /addEventListener\(\s*"scroll"/]) {
        expect(source, relative(file)).not.toMatch(pattern);
      }
    }
  });

  it("installs no smooth-scroll or scroll-position override", () => {
    for (const file of SOURCE_FILES) {
      const source = read(file);
      expect(source, relative(file)).not.toContain("scrollIntoView");
      expect(source, relative(file)).not.toContain("window.scrollTo");
      expect(source, relative(file)).not.toContain("scrollRestoration");
    }
  });

  it("adds no smooth scroll-behavior in CSS", () => {
    const css = readFileSync(path.join(SRC, "app/globals.css"), "utf8");

    expect(css).not.toContain("scroll-behavior: smooth");
  });

  it("keeps scroll-linked motion to the two approved places", () => {
    const users = SOURCE_FILES.filter((file) => read(file).includes("useScroll("));

    expect(users.map(relative).sort()).toEqual([
      "motion/Parallax.tsx",
      "motion/TimelineRail.tsx",
    ]);
  });
});

describe("motion never reaches server-only or commerce code", () => {
  /**
   * Directories that must stay free of any animation dependency. These are
   * the modules that talk to Stripe, R2, Resend, and Sanity, plus the pure
   * logic the commerce and contact flows are built from.
   */
  const SERVER_DIRECTORIES = [
    "commerce",
    "contact",
    "content",
    "launch",
    "sanity",
    "seo",
    "server",
    "data",
  ];

  it.each(SERVER_DIRECTORIES)("no module under src/%s/ imports Motion", (directory) => {
    const offenders = SOURCE_FILES.filter(
      (file) => relative(file).startsWith(`${directory}/`) && read(file).includes("motion/react"),
    ).map(relative);

    expect(offenders).toEqual([]);
  });

  it("leaves the API routes untouched by motion", () => {
    const routes = SOURCE_FILES.filter((file) => relative(file).startsWith("app/api/"));

    expect(routes.length).toBeGreaterThan(4);
    for (const file of routes) {
      expect(read(file), relative(file)).not.toContain("motion");
    }
  });
});

describe("client boundaries stay bounded", () => {
  it("keeps every route entry a Server Component", () => {
    // Motion is introduced through small client wrappers that receive
    // server-rendered children. No page was converted to run in the browser.
    const pages = SOURCE_FILES.filter((file) => /app\/.*\/?page\.tsx$/.test(relative(file)));

    expect(pages.length).toBeGreaterThanOrEqual(8);
    for (const file of pages) {
      expect(read(file), relative(file)).not.toMatch(/^\s*["']use client["']/);
    }
  });

  it("keeps the root layout a Server Component", () => {
    expect(read(path.join(SRC, "app/layout.tsx"))).not.toMatch(/^\s*["']use client["']/);
  });

  it("declares every Motion-importing module a Client Component", () => {
    // Motion's hooks and components cannot run on the server. A module that
    // imported them without the directive would fail at build time.
    for (const file of MOTION_FILES) {
      expect(read(file), relative(file)).toMatch(/^\s*["']use client["']/);
    }
  });
});

describe("animation stays presentation-only", () => {
  it("leaves the contact form's live region and focus target un-animated", () => {
    const source = read(path.join(SRC, "components/contact/ContactForm.tsx"));

    // This element is both the polite live region and the node the submit
    // handler moves focus to. Wrapping it in an animation wrapper would
    // change its identity across renders and break both.
    expect(source).toContain(
      '<div aria-live="polite" ref={resultRef} role="status" tabIndex={-1}>',
    );
    // The error summary is the other focus target, for the same reason.
    expect(source).toMatch(/ref=\{summaryRef\}[\s\S]{0,80}tabIndex=\{-1\}/);
  });

  it("changes nothing about contact validation or anti-spam handling", () => {
    const source = read(path.join(SRC, "components/contact/ContactForm.tsx"));

    expect(source).toContain("validateContactFormValues");
    expect(source).toContain("companyWebsite");
    expect(source).toContain("formStartedAt");
    expect(source).toContain("noValidate");
  });

  it("never animates the price or the running track total", () => {
    // "Do not animate price changes in a way that obscures the actual price":
    // the simplest guarantee is that the price node is plain markup.
    const panel = read(path.join(SRC, "components/album/PurchasePanel.tsx"));
    const price = panel.match(/<span className="font-display[^]*?<\/span>/)?.[0] ?? "";

    expect(price).toContain("selected.price.toFixed(2)");
    expect(price).not.toContain("FadeIn");
    expect(price).not.toContain("m.");

    const selector = read(path.join(SRC, "components/album/TrackSelector.tsx"));
    const total = selector.match(/<div aria-live="polite"[^]*?<\/div>/)?.[0] ?? "";

    expect(total).toContain("selection.totalDisplay");
    expect(total).not.toContain("FadeIn");
  });

  it("keeps the track-selection fieldset and its native checkboxes plain", () => {
    const source = read(path.join(SRC, "components/album/TrackSelector.tsx"));
    const fieldset = source.match(/<fieldset[^]*?<\/fieldset>/)?.[0] ?? "";

    expect(fieldset).toContain('type="checkbox"');
    expect(fieldset).not.toContain("FadeIn");
    expect(fieldset).not.toContain("Stagger");
  });
});

describe("audio and commerce behaviour is unchanged", () => {
  it("introduces no autoplay", () => {
    for (const file of SOURCE_FILES) {
      expect(read(file), relative(file)).not.toMatch(/autoPlay[={]/);
    }
  });

  it("adds no visualiser, waveform, or equaliser", () => {
    for (const file of SOURCE_FILES) {
      const source = read(file);
      for (const forbidden of ["AudioContext", "createAnalyser", "getByteFrequencyData"]) {
        expect(source, relative(file)).not.toContain(forbidden);
      }
    }
  });

  it("never animates the seek bar beyond real playback", () => {
    // The progress element is driven by `currentTime` only; introducing a
    // Motion animation here would make the bar lie about where playback is.
    for (const file of ["components/media/SeekSlider.tsx", "components/media/audio-engine.ts"]) {
      expect(read(path.join(SRC, file)), file).not.toContain("motion/react");
    }
  });

  it("leaves the Checkout and download request paths free of motion", () => {
    for (const file of [
      "components/album/useTrackSelection.ts",
      "components/album/track-selection.ts",
      "components/purchase/DownloadAction.tsx",
      "components/purchase/PurchasedTrackDownloads.tsx",
    ]) {
      expect(read(path.join(SRC, file)), file).not.toContain("motion/react");
    }
  });
});
