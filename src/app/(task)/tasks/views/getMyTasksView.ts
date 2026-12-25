import type { MyTasksView } from './types'

export type MyTasksViewInput = {
  /** Any task at all, before search and filters. */
  hasTasks: boolean
  /** Rows left after search and filters. */
  hasMatches: boolean
  /** The first load, or a search that is still loading. */
  loading: boolean
  /** A list query failed. */
  failed: boolean
  /** Search text, a category or Hosted / Quoted is set. */
  filtered: boolean
  /** The person has a worker profile: their first job is to quote (FE-532). */
  hasWorkerProfile: boolean
}

/** Whether there are tasks at all comes first, then what the search left. */
export function getMyTasksView({
  hasTasks,
  hasMatches,
  loading,
  failed,
  filtered,
  hasWorkerProfile,
}: MyTasksViewInput): MyTasksView {
  if (!hasTasks) {
    if (loading) return 'loading'
    if (failed) return 'error'
    return hasWorkerProfile ? 'emptyWorker' : 'empty'
  }
  if (hasMatches) return 'list'
  if (loading) return 'searching'
  if (failed) return 'searchFailed'
  return filtered ? 'noMatches' : 'list'
}
