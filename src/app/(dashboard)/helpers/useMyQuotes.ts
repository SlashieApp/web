'use client'

import { useQuery } from '@apollo/client/react'
import { useMemo } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { quotePriceFromCache } from '@/app/(dashboard)/quotes/helpers/quotePriceFromCache'
import MyQuotes from '@/app/(task)/tasks/graphql/MyQuotes.gql'
import type { MyQuotesQueryData } from '@/graphql/tasks-query.types'
import type { MyQuoteItem } from '@/utils/dashboardHelpers'
import type { TaskListVariables } from '@/utils/taskListQuery'

/** Worker inbox: tasks where the caller has submitted at least one quote. */
export function useMyQuotes(variables?: TaskListVariables) {
  const me = useUserStore((s) => s.me)
  const { data, previousData, loading, error, refetch } = useQuery<
    MyQuotesQueryData,
    TaskListVariables
  >(MyQuotes, {
    variables,
    fetchPolicy: 'cache-and-network',
    skip: !me,
  })

  // The rows stay while a new search loads; a failed one still shows its error.
  const shown = data ?? (loading ? previousData : undefined)
  const quotedTasks = shown?.me?.worker?.quotedTasks ?? []

  const sentQuotes = useMemo((): MyQuoteItem[] => {
    if (!me) return []

    return quotedTasks.flatMap((task) =>
      (task.quotes ?? [])
        .filter((quote) => quote.workerUserId === me.id)
        .map((quote) => {
          const cachedPrice = quotePriceFromCache(quote.id)
          const resolvedPrice = quote.price ?? cachedPrice
          return {
            task,
            quote: resolvedPrice ? { ...quote, price: resolvedPrice } : quote,
          }
        }),
    )
  }, [quotedTasks, me])

  return {
    me,
    loading,
    failed: Boolean(error),
    refetch,
    sentQuotes,
  }
}
