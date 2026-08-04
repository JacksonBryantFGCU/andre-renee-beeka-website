/**
 * Non-throwing environment check.
 *
 * `src/sanity/env.ts` throws at import time when the required variables are
 * missing, which is correct for code that requires a working Sanity client
 * (e.g. the Studio). The public site's content layer needs to ask "is Sanity
 * configured?" without triggering that throw, so it can fall back to
 * placeholder content during development instead of failing the build.
 */
export function isSanityConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SANITY_PROJECT_ID && process.env.NEXT_PUBLIC_SANITY_DATASET,
  );
}
