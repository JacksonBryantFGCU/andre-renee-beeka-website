import { isSanityConfigured } from "@/sanity/lib/env-check";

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

/** Dynamically imports the Sanity client so unconfigured environments never construct it. */
export async function getSanityClient() {
  const { client } = await import("@/sanity/lib/client");
  return client;
}
