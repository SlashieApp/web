'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'

import { useMarketplaceMapDispatch } from '@/app/(task)/context/MarketplaceMapSession'
import {
  isSearchBrowsePath,
  readListHref,
  taskDetailBackHref,
} from '@/app/(task)/helpers/openTaskDetailFromBrowse'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { stripLocalePrefix } from '@/i18n/navigation'
import { getAuthToken } from '@/utils/auth'
import { backFallbackHref, useGoBack } from '@/utils/goBack'
import { markBack } from '@/utils/usePlaceMemory'

/** The task a preview shows: where its Back goes with nothing behind it. */
function previewedTaskHref(): string {
  return stripLocalePrefix(window.location.pathname).replace(/\/preview$/, '')
}

/**
 * Back for task detail, the page header's back button. It only ever goes to
 * My Tasks or search (FE-210), never browser history; a visitor with nothing
 * to say where they came from goes to the home page. The owner's preview is
 * opened from the task, so there it is the page before (FE-445).
 */
export function useTaskBack() {
  const router = useRouter()
  const localize = useLocalizedHref()
  const mapSession = useMarketplaceMapDispatch()
  const leavePreview = useGoBack(previewedTaskHref)

  return useCallback(() => {
    if (window.location.pathname.endsWith('/preview')) {
      leavePreview()
      return
    }
    const href = localize(
      taskDetailBackHref(
        window.location.search,
        { search: readListHref('search'), tasks: readListHref('tasks') },
        backFallbackHref(Boolean(getAuthToken())),
      ),
    )
    if (isSearchBrowsePath(href)) mapSession?.prepareBrowse()
    // A push, so it says it is a Back: the list opens where it was left.
    markBack(href)
    router.push(href)
  }, [leavePreview, localize, mapSession, router])
}
