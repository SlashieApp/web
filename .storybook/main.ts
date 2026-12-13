import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/nextjs-vite'
import type { RollupLog } from 'rollup'
import { type UserConfig, mergeConfig } from 'vite'
import graphqlLoader from 'vite-plugin-graphql-loader'

/**
 * Stories never reach a real API (FE-551). Storybook builds the app's own
 * Apollo client (`src/utils/apolloClient.ts`), and code that uses it directly
 * (the user store's `getUser()`, Messages, photo uploads) would otherwise send
 * requests to the API in `.env`, the live one. Port 9 on this machine refuses
 * at once, so such a request fails fast and locally. Set here, before the
 * Next.js plugin reads the environment: a value already in `process.env` wins
 * over `.env` files. `NEXT_PUBLIC_STORYBOOK` lets the app skip what only makes
 * sense on a real page (sending the page to `/home` when the API is down).
 */
export const STORYBOOK_API_URL = 'http://127.0.0.1:9'
process.env.NEXT_PUBLIC_GRAPHQL_URL = STORYBOOK_API_URL
process.env.NEXT_PUBLIC_STORYBOOK = 'true'

/**
 * Sign-in stories draw the Google and Apple buttons and the security check
 * (FE-610). The screens hide each one when its public id is unset, so the
 * stories used to pass only on a machine whose `.env` had them. These are
 * placeholders, not real ids. The auth story decorator stands in for the
 * Turnstile and Apple scripts; Google's own script draws nothing for this
 * id, and the stories only measure its container. Set before `.env` is read,
 * so every machine gets the same values; one set in the shell is left alone.
 */
process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||=
  'storybook.apps.googleusercontent.com'
process.env.NEXT_PUBLIC_APPLE_CLIENT_ID ||= 'app.slashie.storybook'
process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||= 'storybook-site-key'

/**
 * Map stories mount Mapbox (FE-637). With no token the map components show
 * their "set the token" note instead, so those stories used to pass only on
 * a machine whose `.env` had one. Under the test runner every machine gets
 * this placeholder, which is not a real token: the map mounts, its tiles are
 * refused, and the stories only check what is drawn on top. Storybook opened
 * by hand keeps the token from `.env`, so its maps still show tiles.
 */
if (process.env.VITEST) {
  process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = 'pk.storybook-placeholder'
}

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const schemaPath = resolve(rootDir, '.codegen/schema.ts')

/** tsconfig `paths` mirrored for Vite/Rollup so `@ui` / `@/*` resolve in stories + MDX. */
const tsconfigPathAliases = [
  { find: /^@ui$/, replacement: resolve(rootDir, 'src/ui/index.ts') },
  { find: /^@ui\//, replacement: `${resolve(rootDir, 'src/ui')}/` },
  { find: /^@\//, replacement: `${resolve(rootDir, 'src')}/` },
]

const isStaticBuild =
  process.env.npm_lifecycle_event === 'build-storybook' ||
  process.env.npm_lifecycle_event === 'prebuild-storybook'

/** Harmless Rollup noise from Next `"use client"` boundaries in dependencies (e.g. framer-motion). */
function isIgnorableRollupWarning(warning: RollupLog): boolean {
  const message = warning.message ?? ''
  return (
    message.includes('Module level directives cause errors when bundled') ||
    message.includes("Can't resolve original location of error")
  )
}

function schemaAliasConfig(
  configType: 'DEVELOPMENT' | 'PRODUCTION',
): UserConfig['resolve'] {
  if (!existsSync(schemaPath)) {
    const message = `[storybook] ${schemaPath} not found. Run \`bun run build-storybook\` (or \`node scripts/prebuild-storybook.mjs\`) before building.`
    if (configType === 'PRODUCTION') {
      throw new Error(message)
    }
    console.warn(message)
    return undefined
  }

  return {
    alias: [{ find: '@codegen/schema', replacement: schemaPath }],
  }
}

const chakraStorybookOrigin = 'https://storybook.chakra-ui.com'
/** Same-origin proxy in dev — avoids CORS on metadata.json 404 from Chakra's host. */
const chakraStorybookDevPath = '/chakra-ui-storybook'

const chakraRef = {
  title: 'Chakra UI',
  url: isStaticBuild ? chakraStorybookOrigin : chakraStorybookDevPath,
  expanded: true,
} as const

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  refs: {
    // Explicit ref (see https://github.com/chakra-ui/chakra-ui/pull/5133).
    'chakra-ui': chakraRef,
    // Disable auto-discovery from @chakra-ui/react package.json (same URL, avoids duplicate/broken ref).
    '@chakra-ui/react': { disable: true },
  },
  addons: [
    '@chromatic-com/storybook',
    // Vitest UI is dev-only; excluding it keeps static builds smaller and avoids test-runtime bundling on Vercel.
    ...(isStaticBuild ? [] : ['@storybook/addon-vitest']),
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
  ],
  framework: '@storybook/nextjs-vite',
  staticDirs: ['../public'],
  async viteFinal(userConfig, { configType }) {
    const schemaResolve = schemaAliasConfig(configType)

    const chakraProxy: UserConfig['server'] = isStaticBuild
      ? undefined
      : {
          proxy: {
            [chakraStorybookDevPath]: {
              target: chakraStorybookOrigin,
              changeOrigin: true,
              rewrite: (path) => path.replace(chakraStorybookDevPath, ''),
            },
          },
        }

    const productionBuild: UserConfig =
      configType === 'PRODUCTION'
        ? {
            resolve: schemaResolve,
            build: {
              sourcemap: false,
              chunkSizeWarningLimit: 3000,
              rollupOptions: {
                onwarn(warning, defaultHandler) {
                  if (isIgnorableRollupWarning(warning)) return
                  defaultHandler(warning)
                },
              },
            },
            esbuild: {
              legalComments: 'none',
            },
            plugins: [graphqlLoader()],
          }
        : {
            resolve: schemaResolve,
            plugins: [graphqlLoader()],
            server: chakraProxy,
          }

    const merged = mergeConfig(userConfig, {
      ...productionBuild,
      resolve: {
        ...productionBuild.resolve,
        alias: [
          ...tsconfigPathAliases,
          ...(Array.isArray(productionBuild.resolve?.alias)
            ? productionBuild.resolve.alias
            : []),
        ],
      },
    })

    if (!existsSync(schemaPath)) {
      return merged
    }

    const existingAlias = Array.isArray(merged.resolve?.alias)
      ? merged.resolve.alias
      : merged.resolve?.alias
        ? Object.entries(merged.resolve.alias).map(([find, replacement]) => ({
            find,
            replacement,
          }))
        : []

    const withoutCodegen = existingAlias.filter((entry) => {
      if (typeof entry === 'string') return entry !== '@codegen/schema'
      if (entry instanceof RegExp) return entry.source !== '@codegen\\/schema'
      return entry.find !== '@codegen/schema'
    })

    return mergeConfig(merged, {
      resolve: {
        alias: [
          { find: '@codegen/schema', replacement: schemaPath },
          ...withoutCodegen,
        ],
      },
    })
  },
}
export default config
