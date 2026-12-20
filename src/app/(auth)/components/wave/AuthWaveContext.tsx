'use client'

import { createContext, useCallback, useContext } from 'react'

import { SessionLoading } from '@/app/(auth)/components/ui/SessionLoading'

export type AuthWaveContextValue = {
  /** The sheet is up (the splash is over). */
  opened: boolean
  /** Keep the splash up; call the returned function to let it go. */
  holdSplash: () => () => void
}

export const AuthWaveContext = createContext<AuthWaveContextValue | null>(null)

/** Inside the wave shell (Log in, Sign up), or null elsewhere and in stories. */
export function useAuthWave() {
  return useContext(AuthWaveContext)
}

/**
 * The session check on Log in. Inside the wave shell it keeps the splash up
 * ("Just a moment…" under the logo) until it unmounts, so the form never
 * shows before the session is known. Once the sheet is already up (a later
 * visit in the same tab), or outside the shell, it is the branded wait.
 */
export function AuthWaveHold() {
  const wave = useAuthWave()
  const holdSplash = wave?.holdSplash
  const onHoldRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !holdSplash) return
      return holdSplash()
    },
    [holdSplash],
  )

  if (!wave) return <SessionLoading />
  if (wave.opened) {
    return <SessionLoading minH="16rem" bg="transparent" />
  }
  return <div ref={onHoldRef} data-auth-wave-hold="" />
}
