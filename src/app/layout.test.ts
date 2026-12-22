import { afterEach, describe, expect, it, vi } from 'vitest'

import messages from '@/app/(marketing)/i11n.json'

import { generateMetadata } from './layout'

const { locale } = vi.hoisted(() => ({ locale: vi.fn() }))

vi.mock('@/i18n/getRequestLocale', () => ({ getRequestLocale: locale }))
vi.mock('./providers', () => ({ Providers: () => null }))
// Fonts load only inside Next's own compiler.
vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: '' }),
  Geist_Mono: () => ({ variable: '' }),
}))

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
