import { cache } from 'react'

import type { PricingQuery } from '@codegen/schema'

import { fetch } from '@/utils/api'
import Pricing from '../graphql/Pricing.gql'

export type PricingRecord = PricingQuery['pricing']

export type PricingPageData = {
  /** Null when the API didn't return plans. */
  pricing: PricingRecord | null
}

/** How long a page keeps the prices it was made with, in seconds. */
export const PRICING_REVALIDATE = 60 * 60
/** How long a page made without prices is kept, in seconds. */
export const PRICING_RETRY = 60

/**
 * Public plans, with one more try when the first gives none. The page is kept
 * for as long as its shortest `revalidate`, so a page that had to try again is
 * made anew within a minute or so, and one bad answer from the API does not
 * leave the page without prices for an hour.
 */
export const getPricingForPage = cache(async (): Promise<PricingPageData> => {
  const first = await fetch<PricingQuery>({
    query: Pricing,
    next: { revalidate: PRICING_REVALIDATE },
  })
  if (first?.data?.pricing) return { pricing: first.data.pricing }

  const second = await fetch<PricingQuery>({
    query: Pricing,
    next: { revalidate: PRICING_RETRY },
  })
  return { pricing: second?.data?.pricing ?? null }
})
