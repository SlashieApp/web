import {
  Currency,
  LoginMethod,
  UserLanguage,
  WorkerPublishState,
  WorkerSubscriptionStatus,
} from '@codegen/schema'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import { AUTH_COOKIE_NAME } from '@/utils/auth'

import type { PricingRecord } from '../helpers/getPricingForPage'

/** What the live API returns: £19.99 a month, a 180-day trial, 3 free quotes. */
export const storyPricing: PricingRecord = {
  productName: 'Slashie Pro',
  priceAmount: 1999,
  priceCurrency: 'gbp',
  priceInterval: 'month',
  priceIntervalCount: 1,
  trialDays: 180,
  freeQuotesPerMonth: 3,
}

/** A plan billed every 3 months (£54 a quarter). */
export const storyQuarterlyPricing: PricingRecord = {
  ...storyPricing,
  priceAmount: 5400,
  priceIntervalCount: 3,
}

type Membership = NonNullable<MeSnapshot['membership']>

/** A free worker who has never subscribed (`NONE`). */
export const freeMembership: Membership = {
  planName: 'Free',
  subscriptionStatus: WorkerSubscriptionStatus.None,
  hasPro: false,
  cancelAtPeriodEnd: false,
  freeQuotesPerMonth: 3,
  quotesUsedThisMonth: 1,
  quotesRemainingThisMonth: 2,
  canStartTrial: true,
  canManageBilling: false,
  canUpgrade: true,
}

/** A customer: Free, and can't subscribe yet (BE-145, FE-591). */
export const customerMembership: Membership = {
  ...freeMembership,
  quotesUsedThisMonth: 0,
  quotesRemainingThisMonth: 3,
  canStartTrial: false,
  canUpgrade: false,
}

/**
 * Signed-in snapshot with only what pricing reads. `worker: null` is a
 * customer; `setupComplete: false` is a worker who hasn't finished setup.
 * The membership is the account's (`me.membership`).
 */
export function buildStoryMe(
  worker: { membership: Membership; setupComplete: boolean } | null,
): MeSnapshot {
  return {
    id: 'user-1',
    email: 'sam@example.com',
    disabled: false,
    emailVerified: true,
    phoneVerified: true,
    createdAt: '2024-01-01T00:00:00.000Z',
    enabledLoginMethods: [LoginMethod.Password],
    deletionBlockers: [],
    savedWorkers: [],
    workerEligibility: worker !== null,
    membership: worker?.membership ?? customerMembership,
    profile: { name: 'Sam Carter', emailVerified: true, phoneVerified: true },
    settings: {
      isProfilePrivate: false,
      language: UserLanguage.En,
      marketingEmails: false,
      acceptsQuoteInvitations: true,
    },
    worker: worker && {
      id: 'worker-1',
      skills: [],
      qualifications: [],
      portfolioUrls: [],
      preferredPaymentMethods: [],
      isVerified: true,
      preferredLocation: {},
      setupProgress: {
        currentSubStep: worker.setupComplete ? 'done' : 'profile',
        completedSubSteps: [],
        isComplete: worker.setupComplete,
      },
      publishState: WorkerPublishState.Published,
      hiddenForVerification: false,
      profileGaps: [],
      earnings: { pending: { amount: 0, currency: Currency.Gbp } },
    },
  }
}

/**
 * Story-only session: `document.cookie` reports the auth cookie (or none) on
 * this page only, `me` is seeded, and `getUser` never settles (no network from
 * Storybook). Real cookies are shared by every test file running at once, so
 * setting one could flip other stories. Returns the cleanup.
 */
export function stubSession(token: string | null, me: MeSnapshot | null) {
  const { getUser } = useUserStore.getState()
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => (token ? `${AUTH_COOKIE_NAME}=${token}` : ''),
    set: () => {},
  })
  useUserStore.setState({
    user: me && { id: me.id, email: me.email, createdAt: me.createdAt },
    me,
    getUser: () => new Promise(() => {}),
  })
  return () => {
    Reflect.deleteProperty(document, 'cookie')
    useUserStore.setState({ user: null, me: null, getUser })
  }
}
