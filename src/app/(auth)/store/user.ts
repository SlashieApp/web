'use client'

import type {
  LoginMutation,
  LoginMutationVariables,
  LoginWithAppleMutation,
  LoginWithAppleMutationVariables,
  LoginWithGoogleMutation,
  LoginWithGoogleMutationVariables,
  MeQuery,
} from '@codegen/schema'
import { useSyncExternalStore } from 'react'
import { create } from 'zustand/react'

import {
  clearAccountDisabled,
  getAccountDisabledFlag,
  isAccountDisabledError,
  markAccountDisabled,
  syncAccountDisabledFromMe,
} from '@/app/(auth)/helpers/accountDisabled'
import type { AppleCredential } from '@/app/(auth)/helpers/appleAuthConfig'
import { parseAuthAbuseError } from '@/app/(auth)/helpers/authAbuseErrors'
import { captchaMutationContext } from '@/app/(auth)/helpers/captchaMutationContext'
import Login from '@/app/(auth)/login/graphql/Login.gql'
import LoginWithApple from '@/app/(auth)/login/graphql/LoginWithApple.gql'
import LoginWithGoogle from '@/app/(auth)/login/graphql/LoginWithGoogle.gql'
import { signUpConsent } from '@/content/legal/termsVersion'
import Me from '@/graphql/Me.gql'
import {
  clearDeletionScheduled,
  getDeletionScheduledFlag,
} from '@/utils/accountDeletionState'
import {
  EVENTS,
  identifyAuthenticatedUser,
  resetAnalyticsIdentity,
  trackFlowFailed,
  trackFlowSucceeded,
} from '@/utils/analytics'
import {
  apolloClient,
  clearSessionCache,
  whenApiAnswers,
} from '@/utils/apolloClient'
import { clearAuthToken, getAuthToken, setAuthToken } from '@/utils/auth'
import {
  cacheGooglePhotoUrl,
  clearCachedGooglePhotoUrl,
  googlePictureFromIdToken,
} from '@/utils/googlePhotoCache'
import { isSessionEndedError } from '@/utils/graphqlErrors'

const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30
const SESSION_MAX_AGE = 60 * 60 * 24 * 7

type AuthUser = {
  id: string
  email: string
  createdAt?: string | null
}

export type MeSnapshot = NonNullable<MeQuery['me']>

type LoginAnalyticsExtras = {
  had_captcha?: boolean
  fail_count_client?: number
  rate_limited?: boolean
}

type LoginInput = {
  email: string
  password: string
  rememberMe?: boolean
  captchaToken?: string | null
  analytics?: LoginAnalyticsExtras
}

/** How a Google or Apple sign-in was started (FE-570). */
export type SocialSignInOptions = {
  /** The screen showed the consent line: send it, so a new account records it. */
  consent?: boolean
}

type UserStore = {
  user: AuthUser | null
  /** Full `me` snapshot mirrored from Apollo. Source of truth for dashboard reads. */
  me: MeSnapshot | null
  isLoading: boolean
  setUser: (user: AuthUser | null) => void
  /** Replace the cached `me` snapshot (typically after `me` query or full mutation). */
  setMe: (me: MeSnapshot | null) => void
  /** Shallow-merge into the cached `me`; ignored when no `me` is present. */
  patchMe: (patch: Partial<MeSnapshot>) => void
  login: (input: LoginInput) => Promise<AuthUser | null>
  /**
   * `options.consent`: the screen showed the consent line (Sign up, Log in),
   * so a new account records it (BE-128). Re-auth while signed in sends none.
   */
  loginWithGoogle: (
    idToken: string,
    options?: SocialSignInOptions,
  ) => Promise<AuthUser | null>
  /**
   * Apple identity token with its raw nonce and one-time code; the name comes
   * only on the first authorization. `options` as for Google.
   */
  loginWithApple: (
    credential: AppleCredential,
    options?: SocialSignInOptions,
  ) => Promise<AuthUser | null>
  logout: () => void
  getUser: () => Promise<AuthUser | null>
}

function toAuthUser(user: unknown): AuthUser | null {
  if (!user || typeof user !== 'object') return null

  const candidate = user as {
    id?: unknown
    email?: unknown
    createdAt?: unknown
  }

  if (typeof candidate.id !== 'string' || typeof candidate.email !== 'string') {
    return null
  }

  return {
    id: candidate.id,
    email: candidate.email,
    createdAt:
      typeof candidate.createdAt === 'string' ? candidate.createdAt : null,
  }
}

function syncStateFromMe(me: MeQuery['me'] | null | undefined): {
  user: AuthUser | null
  me: MeSnapshot | null
} {
  syncAccountDisabledFromMe(me)
  return {
    user: toAuthUser(me),
    me: me ?? null,
  }
}

function applyDisabledFromAuthPayload(user: unknown) {
  if (
    user &&
    typeof user === 'object' &&
    'disabled' in user &&
    (user as { disabled?: unknown }).disabled === true
  ) {
    markAccountDisabled()
  }
}

async function hydrateMeAfterAuth(authUser: unknown): Promise<AuthUser | null> {
  // FE-474: signed in as someone else (re-auth with another account): drop
  // what was cached for the last person before loading this one.
  await clearCacheIfUserChanged(toAuthUser(authUser)?.id)
  try {
    const meResult = await apolloClient.query<MeQuery>({
      query: Me,
      fetchPolicy: 'network-only',
    })
    const synced = syncStateFromMe(meResult.data?.me)
    applyDisabledFromAuthPayload(authUser)
    useUserStore.setState({ ...synced, isLoading: false })
    syncAnalyticsIdentity(synced.me)
    return synced.user
  } catch (error) {
    if (!isAccountDisabledError(error)) throw error
    markAccountDisabled()
    const user = toAuthUser(authUser) ?? useUserStore.getState().user
    useUserStore.setState({ user, isLoading: false })
    return user
  }
}

function syncAnalyticsIdentity(me: MeSnapshot | null) {
  if (!me) return
  const fullName = me.profile?.name?.trim() ?? ''
  const [firstName, ...lastParts] = fullName.split(/\s+/).filter(Boolean)
  identifyAuthenticatedUser({
    id: me.id,
    email: me.email,
    firstName: firstName || undefined,
    lastName: lastParts.join(' ') || undefined,
    emailVerified: me.emailVerified,
    phoneVerified: me.phoneVerified,
    isWorker: Boolean(me.worker?.id),
  })
}

export const useUserStore = create<UserStore>((set, get) => ({
  user: null,
  me: null,
  isLoading: false,
  setUser: (user) => set({ user }),
  setMe: (next) => set(syncStateFromMe(next)),
  patchMe: (patch) => {
    const current = get().me
    if (!current) return
    const next = { ...current, ...patch } as MeSnapshot
    set(syncStateFromMe(next))
  },
  login: async ({
    email,
    password,
    rememberMe = false,
    captchaToken,
    analytics,
  }) => {
    set({ isLoading: true })
    const hadCaptcha = Boolean(captchaToken?.trim() || analytics?.had_captcha)
    try {
      const result = await apolloClient.mutate<
        LoginMutation,
        LoginMutationVariables
      >({
        mutation: Login,
        variables: { email, password },
        context: captchaMutationContext(captchaToken),
      })

      const token = result.data?.login?.token?.trim()
      if (!token) {
        throw new Error('Login succeeded but no session token was returned.')
      }

      setAuthToken(token, rememberMe ? REMEMBER_MAX_AGE : SESSION_MAX_AGE)
      clearCachedGooglePhotoUrl()
      applyDisabledFromAuthPayload(result.data?.login?.user)
      const user = await hydrateMeAfterAuth(result.data?.login?.user)
      trackFlowSucceeded(EVENTS.login_success, {
        method: 'password',
        had_captcha: hadCaptcha,
        fail_count_client: analytics?.fail_count_client,
      })
      return user
    } catch (error) {
      set({ isLoading: false })
      const abuse = parseAuthAbuseError(error)
      trackFlowFailed(EVENTS.login_fail, error, {
        flow: 'login',
        action: 'login',
        operation: 'Login',
        route: '/login',
        extra: {
          method: 'password',
          had_captcha: hadCaptcha,
          fail_count_client: analytics?.fail_count_client,
          rate_limited: abuse.rateLimited,
        },
      })
      throw error
    }
  },
  loginWithGoogle: async (idToken, options) => {
    set({ isLoading: true })
    try {
      const result = await apolloClient.mutate<
        LoginWithGoogleMutation,
        LoginWithGoogleMutationVariables
      >({
        mutation: LoginWithGoogle,
        variables: {
          token: idToken,
          ...(options?.consent ? { consent: signUpConsent() } : {}),
        },
      })

      const token = result.data?.loginWithMethod?.token?.trim()
      if (!token) {
        throw new Error(
          'Google sign-in succeeded but no session token was returned.',
        )
      }

      setAuthToken(token, SESSION_MAX_AGE)
      cacheGooglePhotoUrl(googlePictureFromIdToken(idToken))
      applyDisabledFromAuthPayload(result.data?.loginWithMethod?.user)
      const user = await hydrateMeAfterAuth(result.data?.loginWithMethod?.user)
      trackFlowSucceeded(EVENTS.google_login_success)
      return user
    } catch (error) {
      set({ isLoading: false })
      trackFlowFailed(EVENTS.google_login_fail, error, {
        flow: 'google_login',
        action: 'loginWithGoogle',
        operation: 'LoginWithGoogle',
        route: '/login',
      })
      throw error
    }
  },
  loginWithApple: async ({ idToken, ...rest }, options) => {
    set({ isLoading: true })
    try {
      const result = await apolloClient.mutate<
        LoginWithAppleMutation,
        LoginWithAppleMutationVariables
      >({
        mutation: LoginWithApple,
        variables: {
          token: idToken,
          ...rest,
          ...(options?.consent ? { consent: signUpConsent() } : {}),
        },
      })

      const token = result.data?.loginWithMethod?.token?.trim()
      if (!token) {
        throw new Error(
          'Apple sign-in succeeded but no session token was returned.',
        )
      }

      setAuthToken(token, SESSION_MAX_AGE)
      applyDisabledFromAuthPayload(result.data?.loginWithMethod?.user)
      const user = await hydrateMeAfterAuth(result.data?.loginWithMethod?.user)
      trackFlowSucceeded(EVENTS.apple_login_success)
      return user
    } catch (error) {
      set({ isLoading: false })
      trackFlowFailed(EVENTS.apple_login_fail, error, {
        flow: 'apple_login',
        action: 'loginWithApple',
        operation: 'LoginWithApple',
        route: '/login',
      })
      throw error
    }
  },
  logout: () => {
    clearAuthToken()
    clearCachedGooglePhotoUrl()
    resetAnalyticsIdentity()
    clearAccountDisabled()
    clearDeletionScheduled()
    set({ user: null, me: null })
    void clearSessionCache()
  },
  getUser: async () => {
    const token = getAuthToken()
    if (!token) {
      clearAccountDisabled()
      set({ user: null, me: null, isLoading: false })
      return null
    }

    set({ isLoading: true })
    try {
      const result = await apolloClient.query<MeQuery>({
        query: Me,
        fetchPolicy: 'network-only',
      })
      const synced = syncStateFromMe(result.data?.me)
      // Sign up stores its token and then lands here (FE-474).
      await clearCacheIfUserChanged(synced.user?.id)
      set({ ...synced, isLoading: false })
      syncAnalyticsIdentity(synced.me)
      return synced.user
    } catch (error) {
      if (isAccountDisabledError(error)) {
        markAccountDisabled()
        set({ isLoading: false })
        return get().user
      }
      // Network or server trouble is not a sign-out: keep the session.
      if (!isSessionEndedError(error)) {
        set({ isLoading: false })
        // With no account loaded the header and a task's page treat the person
        // as signed out, and their Try again asks for something else.
        if (!get().me) whenApiAnswers(loadMissedAccount)
        return get().user
      }
      clearAuthToken()
      clearCachedGooglePhotoUrl()
      resetAnalyticsIdentity()
      clearAccountDisabled()
      set({ user: null, me: null, isLoading: false })
      // FE-474: the session is over, so is what was cached for it.
      await clearSessionCache()
      return null
    }
  },
}))

/** Loads the account a lost connection kept back, unless it has come since. */
function loadMissedAccount() {
  const { me, getUser } = useUserStore.getState()
  if (!me) void getUser()
}

/**
 * Clears the cache when `nextUserId` isn't the person this tab last held
 * (FE-474). Signing in again as the same person keeps it.
 */
async function clearCacheIfUserChanged(nextUserId: string | null | undefined) {
  const previous = useUserStore.getState().user?.id
  if (previous && nextUserId && previous !== nextUserId) {
    await clearSessionCache()
  }
}

const accountIsPending = () =>
  !useUserStore.getState().user &&
  Boolean(getAuthToken()) &&
  !getAccountDisabledFlag() &&
  !getDeletionScheduledFlag()

/**
 * Someone is signed in, but their account is not here: it is on its way, or
 * the connection dropped (FE-746). They are not a guest. False on the server
 * and in the first render, which have no cookie to read, and for a suspended
 * or closing account, which has its own screens.
 */
export function useAccountPending() {
  return useSyncExternalStore(
    useUserStore.subscribe,
    accountIsPending,
    () => false,
  )
}

/** Stable selector hook for the current `me` snapshot (Zustand-mirrored). */
export function useMe() {
  return useUserStore((state) => state.me)
}
