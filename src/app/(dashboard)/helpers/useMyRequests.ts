'use client'

import { useQuery } from '@apollo/client/react'
import { useMemo } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import MyRequests from '@/app/(task)/tasks/graphql/MyRequests.gql'
import type { MyRequestsQueryData } from '@/graphql/tasks-query.types'
import {
  type TaskItem,
  isQuoteAwarded,
  isTaskCompleted,
} from '@/utils/dashboardHelpers'
import type { TaskListVariables } from '@/utils/taskListQuery'

/** Customer inbox: tasks the user posted (`me.tasksPosted`). */
export function useMyRequests(variables?: TaskListVariables) {
  const me = useUserStore((s) => s.me)
  const { data, previousData, loading, error, refetch } = useQuery<
    MyRequestsQueryData,
    TaskListVariables
  >(MyRequests, {
    variables,
    fetchPolicy: 'cache-and-network',
    skip: !me,
  })
  // The rows stay while a new search loads; a failed one still shows its error.
  const shown = data ?? (loading ? previousData : undefined)

  const postedTasks = useMemo(() => {
    return (shown?.me?.tasksPosted ?? []) as TaskItem[]
  }, [shown?.me?.tasksPosted])

  const activePostedTasks = useMemo(
    () => postedTasks.filter((t) => !isTaskCompleted(t.status)),
    [postedTasks],
  )

  const completedPostedTasks = useMemo(
    () => postedTasks.filter((t) => isTaskCompleted(t.status)),
    [postedTasks],
  )

  const customerJobs = useMemo(
    () =>
      activePostedTasks.filter((task) =>
        (task.quotes ?? []).some((q) => isQuoteAwarded(q.status)),
      ),
    [activePostedTasks],
  )

  return {
    me,
    loading,
    failed: Boolean(error),
    refetch,
    tasks: postedTasks,
    postedTasks,
    activePostedTasks,
    completedPostedTasks,
    customerJobs,
  }
}
