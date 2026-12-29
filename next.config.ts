import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'
import type { NextConfig } from 'next'

import { COMPANY_SITE_HREF } from './src/content/legal/company'
import { PRERENDERED_PATHS } from './src/i18n/prerenderedPaths'

const nextConfig: NextConfig = {
  // An address that ends in a slash is answered as it is. The `/about/` rows in
  // `redirects` are there because of this.
  skipTrailingSlashRedirect: true,
  // Next would write notes of its own into AGENTS.md each time `next dev` starts,
  // and stop an agent's first run to talk about updates. That file is ours.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Cloudflare builds from a clean copy each time, so a cache on disk only
    // costs time to write.
    turbopackFileSystemCacheForBuild: false,
  },
  turbopack: {
    rules: {
      '*.gql': {
        loaders: ['graphql-tag/loader'],
        as: '*.js',
      },
      '*.graphql': {
        loaders: ['graphql-tag/loader'],
        as: '*.js',
      },
    },
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(gql|graphql)$/,
      exclude: /node_modules/,
      loader: 'graphql-tag/loader',
    })
    return config
  },
  // HTTPS only. The old host added this by itself, and Cloudflare does not.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
        ],
      },
      // The pages that are the same for everyone: a browser may keep one, and
      // asks each time whether it is still the current one. Without this
      // OpenNext lets it show an old page for 30 days, which after a deploy
      // points at files that are gone, and it does the same to any value with
      // `s-maxage` in it. These paths only, because this would take `no-store`
      // off pages with personal data.
      ...PRERENDERED_PATHS.flatMap((path) => [path, `/zh-hk${path}`]).map(
        (source) => ({
          source,
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=0, must-revalidate',
            },
          ],
        }),
      ),
    ]
  },
  async redirects() {
    // Non-default locale keeps its slug; English destinations are unprefixed.
    const zhHk = 'zh-hk'
    return [
      {
        source: `/${zhHk}/task/:slug`,
        destination: `/${zhHk}/tasks/:slug`,
        permanent: true,
      },
      {
        source: '/en/task/:slug',
        destination: '/tasks/:slug',
        permanent: true,
      },
      {
        source: '/task/:slug',
        destination: '/tasks/:slug',
        permanent: true,
      },
      {
        source: `/${zhHk}/task/:slug/quote`,
        destination: `/${zhHk}/tasks/:slug/quote`,
        permanent: true,
      },
      {
        source: '/en/task/:slug/quote',
        destination: '/tasks/:slug/quote',
        permanent: true,
      },
      {
        source: '/task/:slug/quote',
        destination: '/tasks/:slug/quote',
        permanent: true,
      },
      {
        source: `/${zhHk}/requests/:id/order`,
        destination: `/${zhHk}/tasks/:id#task-order`,
        permanent: true,
      },
      {
        source: '/en/requests/:id/order',
        destination: '/tasks/:id#task-order',
        permanent: true,
      },
      {
        source: '/requests/:id/order',
        destination: '/tasks/:id#task-order',
        permanent: true,
      },
      {
        source: `/${zhHk}/tasks/:slug/order`,
        destination: `/${zhHk}/tasks/:slug#task-order`,
        permanent: true,
      },
      {
        source: '/en/tasks/:slug/order',
        destination: '/tasks/:slug#task-order',
        permanent: true,
      },
      {
        source: '/tasks/:slug/order',
        destination: '/tasks/:slug#task-order',
        permanent: true,
      },
      {
        source: `/${zhHk}/jobs`,
        destination: `/${zhHk}/tasks`,
        permanent: true,
      },
      {
        source: '/en/jobs',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: '/jobs',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: `/${zhHk}/jobs/:path*`,
        destination: `/${zhHk}/tasks`,
        permanent: true,
      },
      {
        source: '/en/jobs/:path*',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: '/jobs/:path*',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: `/${zhHk}/worker/plan`,
        destination: `/${zhHk}/billing`,
        permanent: true,
      },
      {
        source: '/en/worker/plan',
        destination: '/billing',
        permanent: true,
      },
      {
        source: '/worker/plan',
        destination: '/billing',
        permanent: true,
      },
      // FE-285 / FE-286: Dashboard and Earnings folded into My tasks.
      {
        source: `/${zhHk}/dashboard`,
        destination: `/${zhHk}/tasks`,
        permanent: true,
      },
      {
        source: '/en/dashboard',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: '/dashboard',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: `/${zhHk}/earnings`,
        destination: `/${zhHk}/tasks`,
        permanent: true,
      },
      {
        source: '/en/earnings',
        destination: '/tasks',
        permanent: true,
      },
      {
        source: '/earnings',
        destination: '/tasks',
        permanent: true,
      },
      // FE-202: the dashboard placeholder became the /messages inbox.
      {
        source: `/${zhHk}/dashboard/messages`,
        destination: `/${zhHk}/messages`,
        permanent: true,
      },
      {
        source: '/en/dashboard/messages',
        destination: '/messages',
        permanent: true,
      },
      {
        source: '/dashboard/messages',
        destination: '/messages',
        permanent: true,
      },
      // The in-app about page moved to the company site. `zh-hk` is the
      // only non-default URL locale; `/en` is the explicit default prefix.
      // Trailing slashes are listed because skipTrailingSlashRedirect is on.
      ...['/about', '/en/about', `/${zhHk}/about`].flatMap((source) =>
        [source, `${source}/`].map((path) => ({
          source: path,
          destination: COMPANY_SITE_HREF,
          permanent: true,
        })),
      ),
    ]
  },
  // Cloudflare Workers has no image service of its own here: photos come from
  // the CDN in the size the API stored them.
  images: { unoptimized: true },
}

export default nextConfig

// Gives `next dev` the Worker's bindings. It starts a Workers runtime, so not in
// a build, nor in Storybook and its tests, which read this file as well.
if (
  process.env.NODE_ENV === 'development' &&
  !process.env.STORYBOOK &&
  !process.env.VITEST
) {
  initOpenNextCloudflareForDev()
}
