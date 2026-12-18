import { cache } from "react";
import { fetchFromSanity, getSanityClient, REVALIDATE_SECONDS } from "@/content/fetch";
import { PAGE_DEFAULTS, type PageContent, type PageType } from "./defaults";
import { mergeContent } from "./merge";

export { HOME_SECTIONS, PAGE_DEFAULTS } from "./defaults";
export type { HomeSection, PageContent, PageType } from "./defaults";

/** How long to wait for Sanity before rendering with the built-in content. */
const PAGE_FETCH_TIMEOUT_MS = 4000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn(`[pages] Sanity did not answer within ${ms}ms — using built-in page content.`);
      resolve(null);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/**
 * Loads an editable page's content: the Sanity "Pages" document laid over the
 * built-in defaults. Never throws — with Sanity unconfigured, unreachable,
 * too slow (see PAGE_FETCH_TIMEOUT_MS), or the document missing, the built-in content is returned.
 *
 * Wrapped in React `cache` so a page and its metadata share one fetch per
 * request.
 */
export const getPageContent = cache(async function getPageContent<T extends PageType>(
  type: T,
): Promise<PageContent<T>> {
  const defaults = PAGE_DEFAULTS[type] as PageContent<T>;
  const doc = await withTimeout(fetchFromSanity(async () => {
    const client = await getSanityClient();
    return client.fetch<Record<string, unknown> | null>(
      `*[_id == $id][0]`,
      { id: type },
      { next: { revalidate: REVALIDATE_SECONDS, tags: [`page:${type}`] } },
    );
  }), PAGE_FETCH_TIMEOUT_MS);
  return doc ? mergeContent(defaults, doc) : defaults;
});
