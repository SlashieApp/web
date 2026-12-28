import { cache } from 'react'

import type { PricingQuery } from '@codegen/schema'

import { fetch } from '@/utils/api'
import Pricing from '../graphql/Pricing.gql'

export type PricingRecord = PricingQuery['pricing']

export type PricingPageData = {
  /** Null when the API didn't return plans. */
  pricing: PricingRecord | null
}

/** Public plans, with one more try when the first gives none. */
export const getPricingForPage = cache(async (): Promise<PricingPageData> => {
  const first = await fetch<PricingQuery>({ query: Pricing })
  if (first?.data?.pricing) return { pricing: first.data.pricing }

  const second = await fetch<PricingQuery>({ query: Pricing })
  return { pricing: second?.data?.pricing ?? null }
})
