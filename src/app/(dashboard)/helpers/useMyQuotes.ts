'use client'

import { useQuery } from '@apollo/client/react'
import { useMemo } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { quotePriceFromCache } from '@/app/(dashboard)/quotes/helpers/quotePriceFromCache'
import MyQuotes from '@/app/(task)/tasks/graphql/MyQuotes.gql'
import type { MyQuotesQueryData } from '@/graphql/tasks-query.types'
import type { MyQuoteItem } from '@/utils/dashboardHelpers'
import type { TaskListVariables } from '@/utils/taskListQuery'
import { useShownData } from '@/utils/useShownData'

/** Worker inbox: tasks where the caller has submitted at least one quote. */
export function useMyQuotes(variables?: TaskListVariables) {
  const me = useUserStore((s) => s.me)
  const result = useQuery<MyQuotesQueryData, TaskListVariables>(MyQuotes, {
    variables,
    fetchPolicy: 'cache-and-network',
    skip: !me,
  })
  const { loading, error, refetch } = result
  const shown = useShownData(result)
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
    /** It shows its rows, new or from memory. */
    hasData: Boolean(shown),
    failed: Boolean(error),
    refetch,
    sentQuotes,
  }
}
