'use client'

import { useEffect, useRef } from 'react'

import { useLocale } from '@/i18n/LocaleProvider'
import { withLocale } from '@/i18n/navigation'

import { useTaskBrowseData } from '../../context/TaskBrowseProvider'
import {
  rememberListHref,
  rememberSearchPick,
} from '../../helpers/openTaskDetailFromBrowse'
import { buildSearchUrl } from '../helpers/searchQueryParams'

/**
 * Mirrors the search centre, the search text and the date and budget into the
 * URL query (history.replaceState — no navigation) so any /search view is
 * shareable and Back returns to it, with the picked card kept beside it.
 * A worker's saved area (`preferred`) is personal and stays out of the URL.
 */
export function SearchUrlSync() {
  const locale = useLocale()
  const { referenceLocation, searchText, dateFilter, budget, selectedTaskId } =
    useTaskBrowseData()

  const hasCustomCenter =
    referenceLocation.source !== 'default' &&
    referenceLocation.source !== 'preferred'

  const searchHref = buildSearchUrl({
    lat: hasCustomCenter ? referenceLocation.lat : undefined,
    lng: hasCustomCenter ? referenceLocation.lng : undefined,
    taskSearchText: searchText || undefined,
    dateFilter: dateFilter ?? undefined,
    budget,
  })
  const url = withLocale(locale, searchHref)

  const lastUrlRef = useRef<string | null>(null)
  useEffect(() => {
    if (lastUrlRef.current === url) return
    lastUrlRef.current = url
    window.history.replaceState(window.history.state, '', url)
    // Task detail's back returns to this view (FE-210).
    rememberListHref('search', searchHref)
  }, [url, searchHref])
  useEffect(() => rememberSearchPick(selectedTaskId), [selectedTaskId])

  return null
}
