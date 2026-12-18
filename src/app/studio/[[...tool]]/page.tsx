/**
 * This route is responsible for the built-in authoring environment using Sanity Studio.
 * All routes under your studio path is handled by this file using Next.js' catch-all routes:
 * https://nextjs.org/docs/routing/dynamic-routes#catch-all-routes
 *
 * You can learn more about the next-sanity package here:
 * https://github.com/sanity-io/next-sanity
 */

import { NextStudio } from 'next-sanity/studio'
import config from '../../../../sanity.config'

export const dynamic = 'force-static'

export { metadata, viewport } from 'next-sanity/studio'

/**
 * The root layout wraps every route in the site header and footer. Studio is
 * pinned over the whole window so editors get the full screen, without the
 * public site's navigation sitting on top of the editor.
 */
export default function StudioPage() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
      <NextStudio config={config} />
    </div>
  )
}
