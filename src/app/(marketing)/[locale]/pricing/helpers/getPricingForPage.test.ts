import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  PRICING_RETRY,
  PRICING_REVALIDATE,
  getPricingForPage,
} from './getPricingForPage'

const { fetch } = vi.hoisted(() => ({ fetch: vi.fn() }))

vi.mock('@/utils/api', () => ({ fetch }))

const pricing = { currency: 'GBP' }
const kept = () => fetch.mock.calls.map(([options]) => options.next.revalidate)

describe('getPricingForPage', () => {
  beforeEach(() => fetch.mockReset())

  it('keeps the prices for an hour', async () => {
    fetch.mockResolvedValue({ data: { pricing } })
    expect(await getPricingForPage()).toEqual({ pricing })
    expect(kept()).toEqual([PRICING_REVALIDATE])
  })

  it('asks once more, and keeps that page for a minute', async () => {
    fetch.mockResolvedValueOnce(null)
    fetch.mockResolvedValueOnce({ data: { pricing } })
    expect(await getPricingForPage()).toEqual({ pricing })
    expect(kept()).toEqual([PRICING_REVALIDATE, PRICING_RETRY])
  })

  it('makes no price up when the API has none', async () => {
    fetch.mockResolvedValue({ data: { pricing: null } })
    expect(await getPricingForPage()).toEqual({ pricing: null })
    expect(kept()).toEqual([PRICING_REVALIDATE, PRICING_RETRY])
  })
})
