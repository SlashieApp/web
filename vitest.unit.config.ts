import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configDefaults, defineConfig } from 'vitest/config'

const dirname =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [
    {
      // A query is its text here: enough for a test that never sends it.
      name: 'gql-as-text',
      transform: (code, id) =>
        id.endsWith('.gql')
          ? `export default ${JSON.stringify(code)}`
          : undefined,
    },
  ],
  resolve: {
    alias: {
      '@': path.join(dirname, 'src'),
      '@codegen/schema': path.join(dirname, '.codegen/schema.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Real-browser tests run with `vitest.config.mts`.
    exclude: [...configDefaults.exclude, 'src/**/*.browser.test.ts'],
  },
})
