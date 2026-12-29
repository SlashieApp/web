'use client'

import { Box } from '@chakra-ui/react'
import { useCallback, useRef, useState } from 'react'

import { useMe, useUserStore } from '@/app/(auth)/store/user'
import { useHasAuthSession } from '@/app/helpers/useHasAuthSession'
import { useLocale } from '@/i18n/LocaleProvider'
import { getAuthToken } from '@/utils/auth'

import { formatPlanDate } from '../helpers/formatPricing'
import type { PricingRecord } from '../helpers/getPricingForPage'
import type messages from '../i11n.json'
import { PRICING_VIEWS, getPricingView } from '../views'
import { PricingPlanCards } from './ui/plan/PricingPlanCards'
import { PricingErrorState } from './ui/state/PricingErrorState'

type PricingCopy = (typeof messages)['en']

/**
 * Works out who's looking (the browser's session cookie, then the profile) and
 * renders that view. The page's HTML is a guest's. With a session, the buttons
 * are placeholders from the first render in the browser until the profile
 * loads, so a worker never gets to press a customer's button.
 */
export function PricingPlans({
  pricing,
  copy,
}: {
  pricing: PricingRecord | null
  copy: Pick<PricingCopy, 'plans' | 'intervals' | 'unavailable'>
}) {
  const me = useMe()
  const locale = useLocale()
  const getUser = useUserStore((s) => s.getUser)
  const hasSession = useHasAuthSession()
  const [checked, setChecked] = useState(false)
  const startedRef = useRef(false)

  const onMount = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || startedRef.current) return
      startedRef.current = true
      if (!getAuthToken() || useUserStore.getState().me) {
        setChecked(true)
        return
      }
      void getUser().finally(() => setChecked(true))
    },
    [getUser],
  )

  const view = getPricingView({
    available: pricing !== null,
    session: me ? 'signedIn' : hasSession && !checked ? 'checking' : 'guest',
    worker: me?.worker
      ? {
          setupComplete: Boolean(me.worker.setupProgress?.isComplete),
          // Slashie Pro is the account's (BE-145, FE-591).
          membership: me.membership ?? null,
        }
      : null,
  })
  const config = PRICING_VIEWS[view]
  // The date the paid card names: when the trial ends, or when the plan ends.
  const membership = me?.membership
  const paidDate =
    config.paid === 'trialing'
      ? formatPlanDate(membership?.trialEndsAt, locale)
      : config.paid === 'ending'
        ? formatPlanDate(
            membership?.currentPeriodEnd ?? membership?.trialEndsAt,
            locale,
          )
        : null

  return (
    <>
      <Box ref={onMount} display="none" aria-hidden />
      {pricing && config.plans ? (
        <PricingPlanCards
          pricing={pricing}
          config={config}
          copy={copy.plans}
          intervals={copy.intervals}
          paidDate={paidDate}
        />
      ) : (
        <PricingErrorState copy={copy.unavailable} />
      )}
    </>
  )
}
