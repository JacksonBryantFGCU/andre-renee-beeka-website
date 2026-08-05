import { createClient } from 'next-sanity'

import { apiVersion, dataset, projectId } from '../env'

// The CDN caches published documents for a short window of its own, on top
// of the Next.js Data Cache in src/content/fetch.ts. That's the right
// tradeoff in production (paired with REVALIDATE_SECONDS), but in
// development it adds a second, invisible layer of staleness on top of
// whatever the Next cache is already holding — bypass it outside production
// so a Studio publish is reflected on the next request.
const useCdn = process.env.NODE_ENV === 'production'

export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn,
})
