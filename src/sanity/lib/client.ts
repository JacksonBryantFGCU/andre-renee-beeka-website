import { createClient } from 'next-sanity'

import { apiVersion, dataset, projectId } from '../env'

// The CDN caches published documents for a short window of its own, on top
// of the Next.js Data Cache in src/content/fetch.ts. That's the right
// tradeoff in production (paired with REVALIDATE_SECONDS), but in
// development it adds a second, invisible layer of staleness on top of
// whatever the Next cache is already holding — bypass it outside production
// so a Studio publish is reflected on the next request.
const useCdn = process.env.NODE_ENV === 'production'

// Optional, server-only (no NEXT_PUBLIC_ prefix, so it's never bundled to
// the browser). A read-only "Viewer" token, when present, authenticates
// reads through the project's normal role grants instead of the dataset's
// anonymous "public" grant. This does not change what's readable — it's
// still published-only content, no perspective override — it only changes
// *how* the read is authorized. Falls back to the previous unauthenticated
// behavior when unset, so a dataset that genuinely serves public reads
// correctly still works without any token.
const token = process.env.SANITY_API_READ_TOKEN

export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn,
  ...(token ? { token } : {}),
})
