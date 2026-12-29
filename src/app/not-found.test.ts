import { afterEach, describe, expect, it, vi } from 'vitest'

import messages from '@/app/(marketing)/i11n.json'

import NotFound, { generateMetadata } from './not-found'

const { locale } = vi.hoisted(() => ({ locale: vi.fn() }))

vi.mock('@/i18n/getRequestLocale', () => ({ getRequestLocale: locale }))
vi.mock('./NotFoundScreen', () => ({ NotFoundScreen: () => null }))

/** Such a page is the 404 page: a wrong or old link still gets shared. */
describe('a link to a page with no title of its own (FE-677)', () => {
  afterEach(() => locale.mockReset())

  it.each([
    ['en', messages.en, '/images/share-en.png'],
    ['zh-hk', messages.zh_hk, '/images/share-zh-hk.png'],
  ])("shows the home page's card in %s", async (tag, copy, url) => {
    locale.mockResolvedValue(tag)
    const { title, description } = copy.landing.metadata
    const card = { title, description, images: [{ url }] }
    expect(await generateMetadata()).toMatchObject({
      title,
      description,
      openGraph: card,
      twitter: card,
    })
  })

  it('does not tell search engines that it is the home page', async () => {
    locale.mockResolvedValue('en')
    expect(await generateMetadata()).not.toHaveProperty('alternates')
  })
})

// Next renders it along with every page: one read of the request here and no
// page can be made at build time (web#888).
it('draws the 404 page without reading the request', () => {
  NotFound()
  expect(locale).not.toHaveBeenCalled()
})
