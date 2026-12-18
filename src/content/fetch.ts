import { isSanityConfigured } from "@/sanity/lib/env-check";

/**
 * Caching policy for all content-source reads.
 *
 * Every `client.fetch()` call in `src/content/*.ts` passes this as its Next.js
 * `next.revalidate` option. This is deliberately centralized here rather than
 * set ad hoc per page/query, so the whole site shares one predictable
 * freshness window. Visitors only ever see published documents; drafts are
 * read only in Draft Mode (see `getSanityClient`).
 *
 * - Production: pages stay statically generated (no route is forced
 *   `dynamic`), and the underlying data is revalidated in the background at
 *   most every 10 minutes.
 * - Development: `0` makes Next.js revalidate on every request (see
 *   https://nextjs.org/docs/app/api-reference/functions/fetch#optionsnextrevalidate),
 *   so a Studio publish shows up on the next reload instead of waiting out a
 *   10-minute window — paired with `useCdn: false` in the Sanity client so
 *   neither cache layer holds a stale published document locally.
 */
export const REVALIDATE_SECONDS = process.env.NODE_ENV === "production" ? 600 : 0;

/**
 * Runs a Sanity fetch with the project's fallback strategy.
 *
 * - Sanity unconfigured (no env vars) → returns `data: null` silently. This is
 *   expected during local development before a project is connected.
 * - Query succeeds but returns nothing seeded yet → caller treats an empty/
 *   null result the same way, also silently. This is expected before content
 *   has been entered in Studio.
 * - Query throws → logs the error (so a genuine failure is visible in dev/CI
 *   logs) and still returns `data: null` so the public build does not fail.
 *
 * Callers are expected to fall back to placeholder content whenever
 * `data` is null/empty.
 */
export async function fetchFromSanity<T>(fetcher: () => Promise<T>): Promise<T | null> {
  if (!isSanityConfigured()) return null;

  try {
    return await fetcher();
  } catch (error) {
    console.error("[sanity] query failed:", error);
    return null;
  }
}

/**
 * Dynamically imports the Sanity client so unconfigured environments never construct it.
 *
 * While Draft Mode is on (the site is open in Studio's Presentation tool), this
 * returns the preview client instead: it reads drafts and marks text for
 * click-to-edit. Next.js skips its data cache for Draft Mode requests, so the
 * `revalidate` option callers pass has no effect there. Outside a request
 * (e.g. `generateStaticParams` at build time) `draftMode()` throws, which is
 * treated as "not in draft mode".
 */
export async function getSanityClient() {
  if (await isDraftModeEnabled()) {
    const { previewClient } = await import("@/sanity/lib/preview-client");
    return previewClient;
  }
  const { client } = await import("@/sanity/lib/client");
  return client;
}

async function isDraftModeEnabled(): Promise<boolean> {
  try {
    const { draftMode } = await import("next/headers");
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}
