import { describe, expect, it, vi } from 'vitest'

import { generateMetadata } from './layout'

const { profile } = vi.hoisted(() => ({ profile: vi.fn() }))

vi.mock('@/i18n/getRequestLocale', () => ({
  getRequestLocale: async () => 'en',
}))
vi.mock('./helpers/getPublicProfileForSeo', () => ({
  getPublicProfileForSeo: async () => ({ profile: profile() }),
}))

const metadata = () =>
  generateMetadata({ params: Promise.resolve({ userId: 'user-1' }) })

describe('the picture on a shared profile (FE-677)', () => {
  it("is the person's photo, on a small card", async () => {
    const photo = 'https://cdn.example.com/face.jpg'
    profile.mockReturnValue({ profile: { name: 'Sam', avatarUrl: photo } })
    const { openGraph, twitter } = await metadata()
    expect(openGraph?.images).toEqual([{ url: photo }])
    expect(twitter).toMatchObject({ card: 'summary', images: [photo] })
  })

  it.each([
    ['the person has no photo', { profile: { name: 'Sam', avatarUrl: null } }],
    ['the profile is not public', null],
  ])("is Slashie's, on a large card, when %s", async (_, value) => {
    profile.mockReturnValue(value)
    const { openGraph, twitter } = await metadata()
    const slashie = [expect.objectContaining({ url: '/images/share-en.png' })]
    expect(openGraph?.images).toEqual(slashie)
    expect(twitter).toMatchObject({
      card: 'summary_large_image',
      images: slashie,
    })
  })
})
