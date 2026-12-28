import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

/**
 * Runs the site on Cloudflare Workers. Pages made at build time come from the
 * Worker's own files and change with a deploy. That cache cannot be written to,
 * so a page or a `fetch` that needs `revalidate` is made again on each request:
 * keep it that way, or add an R2 cache and a queue here first.
 *
 * `enableCacheInterception` stays off. It lets browsers use their old copy of a
 * page made at build time for 30 days, also after a deploy.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
})
