import type { Metadata } from 'next'
import { describe, expect, it } from 'vitest'

import { pngSize } from '@/utils/pngSize.testing'

import { metadataFromI11n } from './loadPageI11n'
import { type AppLocale, LOCALES } from './locales'

type Picture = { url: string; width: number; height: number; alt: string }

function pictures(locale: AppLocale) {
  const { openGraph, twitter }: Metadata = metadataFromI11n(
    { title: 'Prices', description: 'What it costs.' },
    { locale, path: '/pricing' },
  )
  return {
    openGraph: openGraph?.images as Picture[] | undefined,
    twitter: twitter?.images as Picture[] | undefined,
  }
}

describe('the picture on a shared link (FE-677)', () => {
  it.each(LOCALES)('is on both kinds of card in %s', (locale) => {
    const { openGraph, twitter } = pictures(locale)
    expect(openGraph).toHaveLength(1)
    expect(twitter).toEqual(openGraph)
  })

  it('has its own words in each language', () => {
    const en = pictures('en').openGraph?.[0]
    const zh = pictures('zh-hk').openGraph?.[0]
    expect(en?.alt).toContain('Help around the corner')
    expect(zh?.alt).toContain('幫手就在街角')
    expect(zh?.url).not.toBe(en?.url)
  })

  it.each(LOCALES)('is a real file at the size it says in %s', (locale) => {
    const picture = pictures(locale).openGraph?.[0]
    expect(picture).toMatchObject({ width: 1200, height: 630 })
    expect(pngSize(picture?.url ?? '')).toEqual({ width: 1200, height: 630 })
  })
})
