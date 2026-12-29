'use client'

import { useSyncExternalStore } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { getAuthToken } from '@/utils/auth'

const readSession = () => Boolean(getAuthToken())
/** The page is made once for everyone, so its HTML is the guest's. */
const guestOnServer = () => false

/**
 * True when this browser has a session cookie. For the prerendered pages, which
 * cannot read it on the server (`getHasAuthSession` does that elsewhere): the
 * HTML and the first render are a guest's, and a signed-in visitor's own
 * version follows as soon as the page is live. Signing in or out updates it.
 */
export function useHasAuthSession(): boolean {
  return useSyncExternalStore(
    useUserStore.subscribe,
    readSession,
    guestOnServer,
  )
}
