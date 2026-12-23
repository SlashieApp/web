'use client'

import { ApolloProvider } from '@apollo/client/react'
import { Box } from '@chakra-ui/react'
import type { Decorator } from '@storybook/nextjs-vite'
import { type ReactNode, useEffect } from 'react'

import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client/core'
import { NEVER, of, throwError } from 'rxjs'

import type { StoryResponse } from '@/app/(auth)/helpers/authStoryDecorator'
import { useUserStore } from '@/app/(auth)/store/user'
import Me from '@/graphql/Me.gql'
import { clearAuthToken, setAuthToken } from '@/utils/auth'

import { TaskDetailProvider } from '../context/TaskDetailProvider'
import Task from '../graphql/Task.gql'
import {
  STORY_TASK_ID,
  type TaskDetailStoryConfig,
  defaultTaskDetailStoryConfig,
  storyMe,
} from './taskDetailStoryFixtures'

// The real `getUser()` asks the live API (through the app Apollo client)
// whenever an auth cookie exists, and a failed answer wipes the seeded `me`.
// Test iframes share one cookie jar, so another story's token can reach a
// render before the effect below stubs it: stub it at import instead.
useUserStore.setState({ getUser: async () => useUserStore.getState().user })

/** The story on screen's canned answers, by operation name (`responses`). */
let storyResponses: Record<string, StoryResponse> = {}

function storyAnswer(operationName: string | undefined) {
  const response = operationName ? storyResponses[operationName] : undefined
  if (!response) return NEVER
  if (response.kind === 'data') return of({ data: response.data })
  if (response.kind === 'graphqlError') {
    return of({
      errors: [
        {
          message: response.message ?? response.code,
          extensions: { code: response.code },
        },
      ],
    })
  }
  return throwError(
    () => new TypeError(response.message ?? 'Network request failed'),
  )
}

/**
 * Story-only Apollo client: all data comes from the seeded cache, and
 * network requests never resolve unless the story gives a canned answer
 * (`responses`, e.g. a mutation). Using the real app client would hit the
 * live API, whose UNAUTHENTICATED response for the fake story token makes
 * the error link clear the auth cookie, collapsing every authed story to
 * the visitor state.
 */
const apolloClient = new ApolloClient({
  link: new ApolloLink((operation) => storyAnswer(operation.operationName)),
  cache: new InMemoryCache(),
})

function TaskDetailStorySeed({
  config,
  children,
}: {
  config: TaskDetailStoryConfig
  children: ReactNode
}) {
  const { viewer, task, order, viewAs, pro } = config
  const taskId = task?.id ?? STORY_TASK_ID

  useEffect(() => {
    // Client Task.gql slice — seed the cache so the provider resolves from fixtures.
    if (task) {
      apolloClient.writeQuery({
        query: Task,
        variables: { id: taskId },
        data: {
          task: {
            __typename: 'Task',
            id: task.id,
            status: task.status,
            bookingStatus: task.bookingStatus,
            canReopen: task.canReopen,
            quoteInvitations: task.quoteInvitations
              ? task.quoteInvitations.map((invitation) => ({
                  __typename: 'TaskQuoteInvitation',
                  ...invitation,
                }))
              : null,
            // The query asks for them (FE-603): without them the seeded task
            // is incomplete and the story shows nothing.
            quoteInvitationLimit: task.quoteInvitationLimit ?? null,
            quoteInvitationsLeft: task.quoteInvitationsLeft ?? null,
            viewerQuoteInvitation: task.viewerQuoteInvitation
              ? {
                  __typename: 'ViewerQuoteInvitation',
                  ...task.viewerQuoteInvitation,
                }
              : null,
            location: task.location
              ? { __typename: 'TaskLocation', ...task.location }
              : null,
            poster: task.poster
              ? {
                  __typename: 'User',
                  ...task.poster,
                  profile: {
                    __typename: 'Profile',
                    contactNumber: null,
                    ...task.poster.profile,
                  },
                }
              : null,
            suspension: task.suspension
              ? { __typename: 'TaskSuspension', ...task.suspension }
              : null,
            timeline: (task.timeline ?? []).map((e) => ({
              __typename: 'TaskTimelineEvent',
              suspensionReason: null,
              ...e,
              actor: e.actor
                ? {
                    __typename: 'User',
                    ...e.actor,
                    profile: { __typename: 'Profile', ...e.actor.profile },
                  }
                : null,
              worker: e.worker
                ? {
                    __typename: 'User',
                    ...e.worker,
                    profile: { __typename: 'Profile', ...e.worker.profile },
                  }
                : null,
            })),
            orders: (order ? [order] : (task.orders ?? [])).map((o) => ({
              __typename: 'Order',
              ...o,
              counterpartySuspension: o.counterpartySuspension
                ? {
                    __typename: 'OrderCounterpartySuspension',
                    ...o.counterpartySuspension,
                  }
                : null,
              agreedPrice: o.agreedPrice
                ? { __typename: 'OrderAgreedPrice', ...o.agreedPrice }
                : o.agreedPrice,
              snapshot: o.snapshot
                ? {
                    __typename: 'OrderSnapshot',
                    ...o.snapshot,
                    location: o.snapshot.location
                      ? { __typename: 'TaskLocation', ...o.snapshot.location }
                      : o.snapshot.location,
                    datetime: o.snapshot.datetime
                      ? { __typename: 'TaskDatetime', ...o.snapshot.datetime }
                      : null,
                  }
                : o.snapshot,
              pendingRequest: o.pendingRequest
                ? {
                    __typename: 'OrderPendingRequest',
                    ...o.pendingRequest,
                    proposedSlots: o.pendingRequest.proposedSlots.map(
                      (slot) => ({ __typename: 'TimeSlot', ...slot }),
                    ),
                  }
                : null,
              onTheWay: o.onTheWay
                ? { __typename: 'OrderOnTheWay', ...o.onTheWay }
                : null,
              invoice: o.invoice
                ? {
                    __typename: 'OrderInvoice',
                    ...o.invoice,
                    dispute: o.invoice.dispute
                      ? {
                          __typename: 'OrderInvoiceDispute',
                          ...o.invoice.dispute,
                        }
                      : null,
                  }
                : null,
            })),
            quotes: task.quotes.map((q) => ({
              __typename: 'Quote',
              ...q,
              proposedSlots: (q.proposedSlots ?? []).map((slot) => ({
                __typename: 'TimeSlot',
                ...slot,
              })),
              price: q.price ? { __typename: 'Price', ...q.price } : null,
              worker: q.worker
                ? {
                    __typename: 'User',
                    ...q.worker,
                    profile: {
                      __typename: 'Profile',
                      contactNumber: null,
                      ...q.worker.profile,
                    },
                    worker: q.worker.worker
                      ? { __typename: 'Worker', ...q.worker.worker }
                      : null,
                  }
                : q.worker,
            })),
          },
        },
      })
    }

    if (viewer === 'visitor') {
      clearAuthToken()
      useUserStore.getState().setMe(null)
      useUserStore.getState().setUser(null)
      return
    }

    setAuthToken('storybook-task-detail-token')
    const me = storyMe(viewer, { pro })
    useUserStore.getState().setMe(me)
    useUserStore.getState().setUser({ id: me.id, email: me.email })
    // The real getUser() hits the live API, fails on the fake story token,
    // and clears the auth cookie — stub it to keep the seeded session.
    useUserStore.setState({
      getUser: async () => useUserStore.getState().user,
    })
    apolloClient.writeQuery({ query: Me, data: { me } })

    return () => {
      clearAuthToken()
      useUserStore.getState().setMe(null)
      useUserStore.getState().setUser(null)
    }
  }, [viewer, task, order, taskId, pro])

  return (
    <TaskDetailProvider
      taskId={taskId}
      initialTask={task ?? null}
      viewAs={viewAs}
    >
      {children}
    </TaskDetailProvider>
  )
}

export function withTaskDetailStory(
  configOverrides: Partial<TaskDetailStoryConfig> = {},
  options?: { maxWidth?: string },
): Decorator {
  const config = defaultTaskDetailStoryConfig(configOverrides)

  return (Story) => {
    storyResponses = config.responses ?? {}
    return (
      <ApolloProvider client={apolloClient}>
        <TaskDetailStorySeed config={config}>
          <Box maxW={options?.maxWidth ?? '520px'} w="full">
            <Story />
          </Box>
        </TaskDetailStorySeed>
      </ApolloProvider>
    )
  }
}
