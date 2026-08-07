import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Source-level guards.
 *
 * These read the application's own files rather than importing them, because
 * the modules under test pull in the Sanity client, the Stripe client, and
 * the R2 client, none of which can be constructed in a bare Node test
 * process. What they assert is structural and does not depend on runtime
 * behaviour: which directives a route declares, and which modules a Client
 * Component is allowed to reach.
 */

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

/** Files carrying the "use client" directive — everything these import is bundled for the browser. */
const CLIENT_FILES = SOURCE_FILES.filter((file) =>
  /^\s*["']use client["']/.test(readFileSync(file, "utf8")),
);

describe("search-indexing directives", () => {
  it("marks the Checkout return page noindex, nofollow", () => {
    const source = read("app/purchase/success/page.tsx");

    expect(source).toMatch(/robots:\s*\{[^}]*index:\s*false/);
    expect(source).toMatch(/robots:\s*\{[^}]*follow:\s*false/);
  });

  it("never renders the Session ID as visible copy on the Checkout return page", () => {
    const source = read("app/purchase/success/page.tsx");

    // The value is passed to the download control as a prop and is never
    // interpolated into rendered text.
    expect(source).not.toMatch(/>\s*\{sessionId\}/);
    expect(source).toContain("sessionId={sessionId as string}");
  });

  it("marks the design-system page noindex", () => {
    expect(read("app/design-system/page.tsx")).toMatch(/robots:\s*\{[^}]*index:\s*false/);
  });

  it("marks the 404 page noindex, since it is served at arbitrary URLs", () => {
    expect(read("app/not-found.tsx")).toMatch(/robots:\s*\{[^}]*index:\s*false/);
  });

  it("gives the Checkout return page no canonical URL and no social metadata", () => {
    const source = read("app/purchase/success/page.tsx");

    expect(source).not.toContain("alternates");
    expect(source).not.toContain("openGraph");
    expect(source).not.toContain("buildRouteMetadata");
  });
});

describe("heading contract", () => {
  /** Public page files, excluding the internal design-system reference page. */
  const PAGE_FILES = SOURCE_FILES.filter(
    (file) =>
      /[\\/]app[\\/].*page\.tsx$/.test(file) &&
      !file.includes("design-system") &&
      !file.includes(`${path.sep}studio${path.sep}`),
  );

  it("finds the page files it is meant to be checking", () => {
    expect(PAGE_FILES.length).toBeGreaterThanOrEqual(8);
  });

  it("declares exactly one H1 per public page", () => {
    for (const file of PAGE_FILES) {
      const source = readFileSync(file, "utf8");
      const relative = path.relative(SRC, file);
      // The home page composes sections and gets its H1 from Hero — asserted
      // separately below.
      if (relative === `app${path.sep}page.tsx`) continue;
      const count = (source.match(/as="h1"|<h1[\s>]/g) ?? []).length;

      // The Checkout return page is the one exception: it declares an H1 per
      // mutually exclusive branch, so exactly one ever renders. There are
      // four — verified payment and failure, for each of the two purchase
      // kinds (full album and individual tracks).
      const expected = relative.includes("success") ? 4 : 1;
      expect(count, `${relative} declares ${count} H1s`).toBe(expected);
    }
  });

  it("gives the error and not-found boundaries an H1 as well", () => {
    for (const file of ["app/not-found.tsx", "app/error.tsx", "app/albums/[slug]/not-found.tsx"]) {
      expect((read(file).match(/as="h1"|<h1[\s>]/g) ?? []).length, file).toBe(1);
    }
  });

  it("gives the home page its H1 through the hero, not the page file", () => {
    // The home page composes sections; its H1 lives in Hero. Asserted so a
    // refactor that drops it is caught here rather than in an audit.
    expect(read("components/home/Hero.tsx")).toContain('as="h1"');
  });
});

describe("server-only code never reaches a Client Component", () => {
  /** Modules that hold or can reach a secret. None may be imported from client code. */
  const FORBIDDEN_IN_CLIENT = [
    "stripe",
    "@aws-sdk/client-s3",
    "@aws-sdk/s3-request-presigner",
    "resend",
    "@/commerce/env",
    "@/commerce/stripe",
    "@/commerce/stripe-client",
    "@/commerce/r2",
    "@/commerce/r2-client",
    "@/commerce/session-verifier",
    "@/commerce/download-authorization",
    "@/contact/env",
    "@/contact/resend-client",
    "@/contact/send",
    "@/sanity/lib/client",
    "@/sanity/env",
  ];

  it("finds the Client Components it is meant to be checking", () => {
    // A regression that silently emptied this list would make every
    // assertion below vacuously pass.
    expect(CLIENT_FILES.length).toBeGreaterThan(5);
  });

  it.each(FORBIDDEN_IN_CLIENT)("no client file imports %s", (moduleName) => {
    const offenders = CLIENT_FILES.filter((file) => {
      const source = readFileSync(file, "utf8");
      return (
        source.includes(`from "${moduleName}"`) ||
        source.includes(`from '${moduleName}'`) ||
        source.includes(`import("${moduleName}")`)
      );
    }).map((file) => path.relative(SRC, file));

    expect(offenders).toEqual([]);
  });

  it("no client file mentions a server-only environment variable", () => {
    const SERVER_ONLY_VARS = [
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_ACCOUNT_ID",
      "R2_BUCKET_NAME",
      "R2_ENDPOINT",
      "RESEND_API_KEY",
      "CONTACT_TO_EMAIL",
      "CONTACT_FROM_EMAIL",
      "SANITY_API_READ_TOKEN",
    ];

    for (const file of CLIENT_FILES) {
      const source = readFileSync(file, "utf8");
      for (const variable of SERVER_ONLY_VARS) {
        expect(source, `${path.relative(SRC, file)} mentions ${variable}`).not.toContain(variable);
      }
    }
  });

  it("no client file reads process.env at all", () => {
    // Only NEXT_PUBLIC_ values would survive bundling anyway, and none of the
    // browser code needs one. Forbidding the whole pattern removes the chance
    // of a non-public variable being reached for by mistake.
    for (const file of CLIENT_FILES) {
      expect(readFileSync(file, "utf8"), path.relative(SRC, file)).not.toContain("process.env");
    }
  });

  it("mounts the Studio runtime from the Studio route and nowhere else", () => {
    // `next-sanity/studio` is what actually pulls the Studio application into
    // a bundle. The schema definitions under src/sanity/ are a different
    // matter: they are imported by sanity.config.ts, which the Studio route
    // loads, and by the CLI — they carry no Studio runtime themselves.
    const importers = SOURCE_FILES.filter((file) =>
      readFileSync(file, "utf8").includes("next-sanity/studio"),
    ).map((file) => path.relative(SRC, file).replace(/\\/g, "/"));

    expect(importers).toEqual(["app/studio/[[...tool]]/page.tsx"]);
  });

  it("keeps the Studio runtime out of every public page and Client Component", () => {
    const publicPages = SOURCE_FILES.filter(
      (file) =>
        file.includes(`${path.sep}app${path.sep}`) &&
        !file.includes(`${path.sep}studio${path.sep}`),
    );

    for (const file of [...publicPages, ...CLIENT_FILES]) {
      const source = readFileSync(file, "utf8");
      const relative = path.relative(SRC, file);

      expect(source, relative).not.toContain("next-sanity/studio");
      expect(source, relative).not.toContain("sanity/structure");
      expect(source, relative).not.toContain("sanity.config");
    }
  });
});

describe("logging never carries a secret or a customer identifier", () => {
  const LOGGING_FILES = SOURCE_FILES.filter((file) => readFileSync(file, "utf8").includes("console."));

  it("logs no signed URL, object key, or raw email", () => {
    const FORBIDDEN_LOG_TOKENS = [
      "downloadUrl",
      "presignedUrl",
      "signedUrl",
      "objectKey",
      "secretAccessKey",
      "apiKey",
    ];

    for (const file of LOGGING_FILES) {
      const source = readFileSync(file, "utf8");
      for (const line of source.split("\n")) {
        if (!line.includes("console.")) continue;
        for (const token of FORBIDDEN_LOG_TOKENS) {
          expect(line, `${path.relative(SRC, file)}: ${line.trim()}`).not.toContain(token);
        }
      }
    }
  });
});
