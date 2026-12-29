import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache'
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue'

/**
 * Runs the site on Cloudflare Workers. Pages made at build time are kept in an
 * R2 bucket, which `opennextjs-cloudflare deploy` fills. A page with a
 * `revalidate` (the ones with prices) is made again in the background once its
 * time is up: a visitor gets the old copy, and the queue asks this Worker for a
 * new one, once however many visitors came by. Both need their bindings in
 * `wrangler.jsonc`.
 *
 * There is no tag cache, so `revalidateTag` and `revalidatePath` do nothing.
 *
 * `enableCacheInterception` stays off. It lets browsers use their old copy of a
 * page made at build time for 30 days, also after a deploy.
 */
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
})
