'use client'

import { useCallback } from 'react'

import { useI11n } from '@/i18n/useI11n'

import bag from './apiErrors/i11n.json'
import { getFriendlyErrorMessage } from './graphqlErrors'

/**
 * `(error, fallback) => words` for a failed request, in the reader's language.
 * `own` holds a screen's lines for the codes it words itself; they win over
 * the shared ones. Pass `fallback` from the screen's copy: it is what shows for
 * a lost connection and for every code without words.
 */
export function useApiErrorMessage(own?: Record<string, string>) {
  const shared = useI11n(bag)
  return useCallback(
    (error: unknown, fallback: string) =>
      getFriendlyErrorMessage(error, { ...shared, ...own }, fallback),
    [own, shared],
  )
}
