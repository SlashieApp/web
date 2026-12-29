import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { localeStaticParams } from './localeParams'
import { PRERENDERED_PATHS, prerenderedRoute } from './prerenderedPaths'

const ROOT = join(process.cwd(), 'src/app/(marketing)/[locale]')

const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).map(
  (file) => file.replaceAll('\\', '/'),
)
const sources = files.filter(
  (file) => /\.tsx?$/.test(file) && !/\.(test|stories)\.tsx?$/.test(file),
)

describe('the prerendered pages', () => {
  it('are the pages of the [locale] folder, no more and no fewer', () => {
    const pages = files
      .filter((file) => file.endsWith('/page.tsx'))
      .map((file) => `/${file.slice(0, -'/page.tsx'.length)}`)
    expect(pages.sort()).toEqual([...PRERENDERED_PATHS].sort())
  })

  it('have a copy in each language', () => {
    expect(localeStaticParams()).toEqual([
      { locale: 'en' },
      { locale: 'zh-hk' },
    ])
  })

  it('are found by their bare path, with or without a slash at the end', () => {
    expect(prerenderedRoute('/home', 'en')).toBe('/en/home')
    expect(prerenderedRoute('/home/', 'en')).toBe('/en/home')
    expect(prerenderedRoute('/help/safety', 'zh-hk')).toBe('/zh-hk/help/safety')
    expect(prerenderedRoute('/zh-hk/home', 'zh-hk')).toBeNull()
    expect(prerenderedRoute('/search', 'en')).toBeNull()
    expect(prerenderedRoute('/', 'en')).toBeNull()
  })

  // One read of the request and a page renders again for every visitor, which
  // ran the live Worker out of CPU time (web#888).
  it.each([
    'src/app/layout.tsx',
    ...sources.map((file) => `src/app/(marketing)/[locale]/${file}`),
  ])('%s reads nothing from the request', (file) => {
    const code = readFileSync(join(process.cwd(), file), 'utf8')
    expect(code).not.toMatch(
      /from '(next\/headers|@\/i18n\/getRequestLocale|@\/app\/helpers\/getHasAuthSession)'|\bsearchParams\b.*Promise|force-dynamic/,
    )
  })
})

const APP = join(process.cwd(), 'src/app')
const otherPages = readdirSync(APP, { recursive: true, encoding: 'utf8' })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => file.endsWith('/page.tsx') && !file.includes('/[locale]/'))

/** A page's own source and that of every layout round it but the root one. */
function sourcesAround(page: string): string {
  const around = [page]
  for (let dir = dirname(page); dir !== '.'; dir = dirname(dir)) {
    around.push(`${dir}/layout.tsx`)
  }
  return around
    .map((file) => join(APP, file))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')
}

// These have one address in the app for both languages, and the proxy says in
// the request which it is. Made at build time, such a page is in English at its
// `/zh-hk` address as well.
describe('every other page is made for each request', () => {
  it.each(otherPages)('%s', (page) => {
    expect(sourcesAround(page)).toMatch(
      /export const dynamic = 'force-dynamic'|await getHasAuthSession\(\)/,
    )
  })
})
