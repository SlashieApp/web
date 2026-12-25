import {
  Currency,
  LoginMethod,
  UserLanguage,
  WorkerPrimaryCategory,
  WorkerProfileGap,
  WorkerPublishState,
  WorkerSubscriptionStatus,
} from '@codegen/schema'

import { AUTH_COOKIE_NAME } from '@/utils/auth'

import type { MeSnapshot } from '../store/user'

export type StoryWorker = NonNullable<MeSnapshot['worker']>
/** The account's Slashie Pro (`me.membership`, BE-145). */
export type StoryMembership = NonNullable<MeSnapshot['membership']>

/** Inline SVG avatar, so a story never loads a remote image. */
export function storyAvatarUrl(initials: string, fill = '#2f7d5b'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="${fill}"/><text x="64" y="64" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="600" fill="#ffffff">${initials}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export type StoryMembershipKind =
  /** A customer: Free, and can't subscribe yet (FE-591). */
  | 'customer'
  | 'free'
  | 'freeLimitReached'
  | 'trial'
  | 'trialCancelling'
  | 'active'
  | 'activeCancelling'
  | 'pastDue'
  | 'unpaid'
  | 'canceled'

const UNLIMITED = {
  planName: 'Slashie Pro',
  hasPro: true,
  freeQuotesPerMonth: 3,
  canStartTrial: false,
  canUpgrade: false,
  canManageBilling: true,
} as const

const FREE = {
  planName: 'Free',
  hasPro: false,
  cancelAtPeriodEnd: false,
  canceledAt: null,
  freeQuotesPerMonth: 3,
  trialEndsAt: null,
  currentPeriodEnd: '2026-11-01T12:00:00.000Z',
  canManageBilling: false,
  canUpgrade: true,
} as const

/** Membership snapshots, one per plan state the dashboard can show. */
export function storyMembership(
  kind: StoryMembershipKind,
  overrides: Partial<StoryMembership> = {},
): StoryMembership {
  const byKind: Record<StoryMembershipKind, StoryMembership> = {
    customer: {
      ...FREE,
      subscriptionStatus: WorkerSubscriptionStatus.None,
      quotesUsedThisMonth: 0,
      quotesRemainingThisMonth: 3,
      canUpgrade: false,
      canStartTrial: false,
    },
    free: {
      ...FREE,
      subscriptionStatus: WorkerSubscriptionStatus.None,
      quotesUsedThisMonth: 1,
      quotesRemainingThisMonth: 2,
      canStartTrial: true,
    },
    freeLimitReached: {
      ...FREE,
      subscriptionStatus: WorkerSubscriptionStatus.None,
      quotesUsedThisMonth: 3,
      quotesRemainingThisMonth: 0,
      canStartTrial: true,
    },
    trial: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.Trialing,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      quotesUsedThisMonth: 0,
      quotesRemainingThisMonth: 3,
      trialEndsAt: '2026-12-09T12:00:00.000Z',
      currentPeriodEnd: '2026-12-09T12:00:00.000Z',
    },
    trialCancelling: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.Trialing,
      cancelAtPeriodEnd: true,
      canceledAt: null,
      quotesUsedThisMonth: 0,
      quotesRemainingThisMonth: 3,
      trialEndsAt: '2026-12-09T12:00:00.000Z',
      currentPeriodEnd: '2026-12-09T12:00:00.000Z',
    },
    active: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.Active,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      quotesUsedThisMonth: 4,
      quotesRemainingThisMonth: 0,
      trialEndsAt: null,
      currentPeriodEnd: '2027-01-09T12:00:00.000Z',
    },
    activeCancelling: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.Active,
      cancelAtPeriodEnd: true,
      canceledAt: null,
      quotesUsedThisMonth: 4,
      quotesRemainingThisMonth: 0,
      trialEndsAt: null,
      currentPeriodEnd: '2027-01-09T12:00:00.000Z',
    },
    pastDue: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.PastDue,
      hasPro: false,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      quotesUsedThisMonth: 3,
      quotesRemainingThisMonth: 0,
      trialEndsAt: null,
      currentPeriodEnd: '2027-01-09T12:00:00.000Z',
    },
    unpaid: {
      ...UNLIMITED,
      subscriptionStatus: WorkerSubscriptionStatus.Unpaid,
      hasPro: false,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      quotesUsedThisMonth: 3,
      quotesRemainingThisMonth: 0,
      trialEndsAt: null,
      currentPeriodEnd: '2027-01-09T12:00:00.000Z',
    },
    canceled: {
      ...FREE,
      subscriptionStatus: WorkerSubscriptionStatus.Canceled,
      canceledAt: '2026-09-20T12:00:00.000Z',
      quotesUsedThisMonth: 1,
      quotesRemainingThisMonth: 2,
      canStartTrial: false,
    },
  }
  return { ...byKind[kind], ...overrides }
}

/** A published worker profile; override fields for drafts and edge cases. */
export function storyWorker(overrides: Partial<StoryWorker> = {}): StoryWorker {
  return {
    id: 'worker-story',
    legalName: 'Sam Carter',
    bio: 'Reliable local handyman with experience in flat-pack assembly, mounting and everyday home repairs.',
    tagline: 'Reliable handyman and flat-pack expert',
    primaryCategory: WorkerPrimaryCategory.Handyman,
    yearsExperience: 6,
    skills: ['Handyman', 'Furniture assembly', 'Flat-pack expert'],
    qualifications: [],
    travelRadiusMiles: 10,
    portfolioUrls: [],
    preferredPaymentMethods: [],
    isVerified: false,
    locationAddress: 'Watford',
    locationLat: 51.6565,
    locationLng: -0.3903,
    preferredLocation: {
      address: 'Watford',
      lat: 51.6565,
      lng: -0.3903,
      name: 'Watford',
    },
    setupProgress: {
      currentSubStep: 'review.submit',
      completedSubSteps: [
        'profile.details',
        'profile.bio',
        'services.skills',
        'services.experience',
      ],
      isComplete: true,
    },
    publishState: WorkerPublishState.Published,
    hiddenForVerification: false,
    // No photo on `storyMe` and no portfolio links.
    profileGaps: [WorkerProfileGap.Photo, WorkerProfileGap.Portfolio],
    earnings: { pending: { amount: 0, currency: Currency.Gbp } },
    ...overrides,
  }
}

/** A worker row whose setup is not finished: a private draft. */
export function storyWorkerDraft(
  overrides: Partial<StoryWorker> = {},
): StoryWorker {
  return storyWorker({
    tagline: null,
    portfolioUrls: [],
    preferredPaymentMethods: [],
    setupProgress: {
      currentSubStep: 'services.skills',
      completedSubSteps: ['profile.details', 'profile.bio'],
      isComplete: false,
    },
    publishState: WorkerPublishState.Draft,
    hiddenForVerification: false,
    profileGaps: [
      WorkerProfileGap.Photo,
      WorkerProfileGap.Headline,
      WorkerProfileGap.Portfolio,
    ],
    ...overrides,
  })
}

type StoryMeOverrides = Partial<Omit<MeSnapshot, 'profile' | 'settings'>> & {
  profile?: Partial<MeSnapshot['profile']>
  settings?: Partial<MeSnapshot['settings']>
}

/**
 * A signed-in customer: verified email, no phone, no worker profile. Pass
 * `worker: storyWorker()` for a worker. `profile.*Verified` follows the
 * top-level flags unless overridden, and a published worker on a private
 * profile reads HIDDEN, as the API reports it.
 */
export function storyMe(overrides: StoryMeOverrides = {}): MeSnapshot {
  const { profile, settings, ...rest } = overrides
  const emailVerified = rest.emailVerified ?? true
  const phoneVerified = rest.phoneVerified ?? false
  const worker =
    rest.worker &&
    settings?.isProfilePrivate &&
    rest.worker.publishState === WorkerPublishState.Published
      ? { ...rest.worker, publishState: WorkerPublishState.Hidden }
      : rest.worker
  return {
    id: 'user-story',
    email: 'sam.carter@example.com',
    disabled: false,
    emailVerified,
    phoneVerified,
    phoneVerifiedAt: phoneVerified ? '2026-06-08T12:00:00.000Z' : null,
    pendingEmail: null,
    pendingPhone: null,
    createdAt: '2026-06-01T12:00:00.000Z',
    deletionScheduledFor: null,
    enabledLoginMethods: [LoginMethod.Password],
    googleLoginEmail: null,
    appleLoginEmail: null,
    deletionBlockers: [],
    savedWorkers: [],
    workerEligibility: Boolean(rest.worker),
    // The account's Slashie Pro (BE-145): Free, and a customer can't subscribe yet.
    membership: storyMembership(rest.worker ? 'free' : 'customer'),
    ...rest,
    worker: worker ?? null,
    profile: {
      name: 'Sam Carter',
      contactNumber: null,
      avatarUrl: null,
      dateOfBirth: null,
      defaultPreferredContactMethod: null,
      emailVerified,
      phoneVerified,
      ...profile,
    },
    settings: {
      isProfilePrivate: false,
      language: UserLanguage.En,
      marketingEmails: false,
      acceptsQuoteInvitations: true,
      ...settings,
    },
  }
}

/** A worker who finished setup and verified their phone. */
export function storyWorkerMe(overrides: StoryMeOverrides = {}): MeSnapshot {
  const { profile, ...rest } = overrides
  return storyMe({
    phoneVerified: true,
    worker: storyWorker(),
    ...rest,
    profile: { contactNumber: '+447700900123', ...profile },
  })
}

/**
 * Story-only: this page's `document.cookie` reports the auth cookie. Real
 * cookies are shared by every test file running at the same time, so setting
 * or clearing one could flip other stories between signed in and out.
 */
export function stubAuthCookie(token = 'story-token') {
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => `${AUTH_COOKIE_NAME}=${token}`,
    set: () => {},
  })
  return () => {
    Reflect.deleteProperty(document, 'cookie')
  }
}
