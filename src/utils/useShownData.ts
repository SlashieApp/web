import { useState } from 'react'

type ListQuery<T> = {
  data?: T
  previousData?: T
  loading: boolean
  error?: unknown
}

/**
 * What a list shows: its answer, or the last search's rows while a new one
 * loads. Once a search has failed those rows are gone until the next answer,
 * Try again included: they do not answer what was asked.
 */
export function useShownData<T>({
  data,
  previousData,
  loading,
  error,
}: ListQuery<T>): T | undefined {
  const [failed, setFailed] = useState(false)
  // Set while it renders, so the old rows are never drawn in between.
  const isFailed = !data && (failed || Boolean(error))
  if (isFailed !== failed) setFailed(isFailed)
  return data ?? (loading && !isFailed ? previousData : undefined)
}
