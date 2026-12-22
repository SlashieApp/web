import { describe, expect, it } from 'vitest'

import { BRAND_PRIMARY } from '@/theme/brand'
import { pngSize } from '@/utils/pngSize.testing'

import manifest from './manifest'

describe('the web manifest (FE-677)', () => {
  it('has the current name and colour, and opens in the browser', () => {
    expect(manifest()).toMatchObject({
      name: 'Slashie',
      theme_color: BRAND_PRIMARY,
      display: 'browser',
    })
  })

  it('names icons that are there, at the size it says', () => {
    const sizes = manifest().icons?.map(({ src }) => {
      const { width, height } = pngSize(src)
      return `${width}x${height}`
    })
    expect(sizes).toEqual(['192x192', '512x512'])
    expect(manifest().icons?.map((icon) => icon.sizes)).toEqual(sizes)
  })
})
