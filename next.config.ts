import type { NextConfig } from 'next'

import { COMPANY_SITE_HREF } from './src/content/legal/company'

/** First-party PostHog reverse-proxy host (same Vercel project as www). */
const POSTHOG_PROXY_HOST = 'e.slashie.app'

/**
 * Local development only (FE-619): task photos served by a local S3 on this
 * machine, as the wiki's Tech-Stack page sets up. Production and preview
 * builds keep the list below and never fetch a local address.
 */
const isDevelopment = process.env.NODE_ENV === 'development'
const LOCAL_IMAGE_HOSTS = isDevelopment
  ? (['127.0.0.1', 'localhost'] as const).map((hostname) => ({
      protocol: 'http' as const,
      hostname,
    }))
  : []

const nextConfig: NextConfig = {
  // PostHog capture paths use trailing slashes (e.g. /e/); do not 308-strip them.
  skipTrailingSlashRedirect: true,
  experimental: {
    // Same-document App Router transitions via React <ViewTransition>.
    // The CSS `@view-transition { navigation: auto }` form is cross-document
    // only and does nothing here.
    viewTransition: true,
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
  /**
   * First-party PostHog reverse proxy for EU cloud.
   * Only active on `e.slashie.app` so apex/app routes are untouched.
   * @see https://posthog.com/docs/advanced/proxy/nextjs
   */
  async rewrites() {
    const onProxyHost = {
      type: 'host' as const,
      value: POSTHOG_PROXY_HOST,
    }
    return [
      {
        source: '/static/:path*',
        has: [onProxyHost],
        destination: 'https://eu-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/array/:path*',
        has: [onProxyHost],
        destination: 'https://eu-assets.i.posthog.com/array/:path*',
      },
      {
        source: '/:path*',
        has: [onProxyHost],
        destination: 'https://eu.i.posthog.com/:path*',
      },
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
  images: {
    dangerouslyAllowLocalIP: isDevelopment,
    remotePatterns: [
      ...LOCAL_IMAGE_HOSTS,
      {
        protocol: 'https',
        hostname: 'cdn.slashie.app',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.googleusercontent.com',
        pathname: '/**',
      },
    ],
  },
}

export default nextConfig
