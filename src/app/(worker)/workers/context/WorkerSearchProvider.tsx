'use client'

import { useQuery } from '@apollo/client/react'
import type {
  WorkerFilter,
  WorkerSort,
  WorkersSearchQuery,
} from '@codegen/schema'
import { SortDirection, WorkerSortField } from '@codegen/schema'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'

import { useTaskBrowseData } from '@/app/(task)/context/TaskBrowseProvider'

import WorkersSearch from '../graphql/WorkersSearch.gql'
import {
  type WorkerSearchItem,
  type WorkersListState,
  workersListState,
} from '../helpers/workerSearchHelpers'

export type WorkerSearchInitialState = {
  searchText?: string | null
  verifiedOnly?: boolean | null
}

type WorkerSearchContextValue = {
  workerSearchInput: string
  setWorkerSearchInput: (v: string) => void
  verifiedOnly: boolean
  setVerifiedOnly: (v: boolean) => void
  submittedWorkerSearchText: string
  submittedVerifiedOnly: boolean
  submitWorkerFilters: () => void
  clearWorkerFilters: () => void
  syncWorkerDraftFromSubmitted: () => void
  isFilterOpen: boolean
  setIsFilterOpen: (open: boolean) => void
  workers: WorkerSearchItem[]
  listState: WorkersListState
  /** A newer search is loading; the workers on screen are the ones before it. */
  isRefreshing: boolean
  /** What the workers on screen were searched by: new once a new search is in. */
  resultsSearchKey: string
  retryWorkers: () => void
}

const WorkerSearchContext = createContext<WorkerSearchContextValue | null>(null)

/**
 * Worker directory data layer. Shares area (center + radius) with
 * `TaskBrowseProvider`; runs `WorkersSearch` for public-safe fields only.
 */
export function WorkerSearchProvider({
  children,
  initialState,
}: {
  children: React.ReactNode
  initialState?: WorkerSearchInitialState
}) {
  const initialStateRef = useRef(initialState)
  const seededSearch = initialStateRef.current?.searchText?.trim() ?? ''
  const seededVerified = initialStateRef.current?.verifiedOnly ?? false

  const {
    searchCenterLat,
    searchCenterLng,
    submittedRadiusMiles,
    resetBrowseRadius,
  } = useTaskBrowseData()

  const [workerSearchInput, setWorkerSearchInput] = useState(seededSearch)
  const [verifiedOnly, setVerifiedOnly] = useState(seededVerified)
  const [submittedWorkerSearchText, setSubmittedWorkerSearchText] =
    useState(seededSearch)
  const [submittedVerifiedOnly, setSubmittedVerifiedOnly] =
    useState(seededVerified)
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const submitWorkerFilters = useCallback(() => {
    setSubmittedWorkerSearchText(workerSearchInput.trim())
    setSubmittedVerifiedOnly(verifiedOnly)
  }, [workerSearchInput, verifiedOnly])

  // The distance is a filter too: Clear filters puts all three back.
  const clearWorkerFilters = useCallback(() => {
    setWorkerSearchInput('')
    setVerifiedOnly(false)
    setSubmittedWorkerSearchText('')
    setSubmittedVerifiedOnly(false)
    resetBrowseRadius()
  }, [resetBrowseRadius])

  const syncWorkerDraftFromSubmitted = useCallback(() => {
    setWorkerSearchInput(submittedWorkerSearchText)
    setVerifiedOnly(submittedVerifiedOnly)
  }, [submittedWorkerSearchText, submittedVerifiedOnly])

  const variables = useMemo(() => {
    const filter: WorkerFilter = {
      lat: searchCenterLat,
      lng: searchCenterLng,
      radiusMiles: submittedRadiusMiles,
    }
    if (submittedWorkerSearchText) filter.search = submittedWorkerSearchText
    if (submittedVerifiedOnly) filter.verifiedOnly = true
    const sort: WorkerSort = {
      field: WorkerSortField.Distance,
      direction: SortDirection.Asc,
    }
    return { filter, sort }
  }, [
    searchCenterLat,
    searchCenterLng,
    submittedRadiusMiles,
    submittedWorkerSearchText,
    submittedVerifiedOnly,
  ])

  const { data, previousData, loading, error, refetch } =
    useQuery<WorkersSearchQuery>(WorkersSearch, {
      variables,
      notifyOnNetworkStatusChange: true,
    })

  // The cards stay while a new search loads; a failed one still shows its error.
  const shown = data ?? (loading ? previousData : undefined)
  const workers = useMemo(() => shown?.workers ?? [], [shown])
  const listState = workersListState({
    // Until an answer or a failure is in, the list is still loading.
    loading: loading || !(data || error),
    hasError: Boolean(error),
    count: workers.length,
    searchText: submittedWorkerSearchText,
    verifiedOnly: submittedVerifiedOnly,
    radiusMiles: submittedRadiusMiles,
  })
  const isRefreshing = loading && workers.length > 0
  const searchKey = JSON.stringify(variables)
  const [resultsSearchKey, setResultsSearchKey] = useState(searchKey)
  if ((data || error) && resultsSearchKey !== searchKey) {
    setResultsSearchKey(searchKey)
  }
  const retryWorkers = useCallback(() => {
    void refetch()
  }, [refetch])

  const value = useMemo<WorkerSearchContextValue>(
    () => ({
      workerSearchInput,
      setWorkerSearchInput,
      verifiedOnly,
      setVerifiedOnly,
      submittedWorkerSearchText,
      submittedVerifiedOnly,
      submitWorkerFilters,
      clearWorkerFilters,
      syncWorkerDraftFromSubmitted,
      isFilterOpen,
      setIsFilterOpen,
      workers,
      listState,
      isRefreshing,
      resultsSearchKey,
      retryWorkers,
    }),
    [
      workerSearchInput,
      verifiedOnly,
      submittedWorkerSearchText,
      submittedVerifiedOnly,
      submitWorkerFilters,
      clearWorkerFilters,
      syncWorkerDraftFromSubmitted,
      isFilterOpen,
      workers,
      listState,
      isRefreshing,
      resultsSearchKey,
      retryWorkers,
    ],
  )

  return (
    <WorkerSearchContext.Provider value={value}>
      {children}
    </WorkerSearchContext.Provider>
  )
}

export function useWorkerSearch(): WorkerSearchContextValue {
  const ctx = useContext(WorkerSearchContext)
  if (!ctx) {
    throw new Error('useWorkerSearch must be used within WorkerSearchProvider')
  }
  return ctx
}
