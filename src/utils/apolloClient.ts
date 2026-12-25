'use client'

import {
  ApolloClient,
  InMemoryCache,
  type Reference,
  from,
  split,
} from '@apollo/client/core'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { setContext } from '@apollo/client/link/context'
import { onError } from '@apollo/client/link/error'
import { createHttpLink } from '@apollo/client/link/http'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { isSubscriptionOperation } from '@apollo/client/utilities'
import { type Client, createClient } from 'graphql-ws'

import { forgetListHrefs } from '@/app/(task)/helpers/openTaskDetailFromBrowse'
import { markAccountDisabled } from '@/utils/accountDisabledState'
import { captureApiError, getCurrentRoute } from '@/utils/analytics'

import { markDeletionScheduled } from './accountDeletionState'
import { clearAuthToken, getAuthToken, isReplacedSession } from './auth'
import {
  isAccountDeletionScheduledError,
  isAccountDisabledError,
  isSessionEndedError,
} from './graphqlErrors'
import { clearPlaces } from './usePlaceMemory'

/** What waits for the API to answer again (`whenApiAnswers`). */
const waitingForApi = new Set<() => void>()

/**
 * Runs `task` once, after the next request the API answers. For something that
 * was lost with the connection and that no Try again on the page asks for.
 */
export function whenApiAnswers(task: () => void) {
  waitingForApi.add(task)
}

const httpLink = createHttpLink({
  uri: `${process.env.NEXT_PUBLIC_GRAPHQL_URL}/graphql`,
  fetch: async (...request) => {
    const response = await fetch(...request)
    if (response.ok && waitingForApi.size > 0) {
      const tasks = [...waitingForApi]
      waitingForApi.clear()
      for (const task of tasks) task()
    }
    return response
  },
})

const authLink = setContext((_, { headers }) => {
  const token = getAuthToken()
  if (!token) {
    return { headers }
  }

  return {
    headers: {
      ...headers,
      authorization: `Bearer ${token}`,
    },
  }
})

const errorLink = onError(({ error, operation }) => {
  if (isAccountDisabledError(error)) {
    if (getAuthToken()) markAccountDisabled()
    return
  }

  // Waiting for deletion: the app swaps to the restore screen.
  if (isAccountDeletionScheduledError(error)) {
    if (getAuthToken()) markDeletionScheduled()
    return
  }

  // A deleted account's session is worthless: drop it like an expired one.
  // Not when a password change just replaced the token it was sent with.
  if (
    isSessionEndedError(error) &&
    !isReplacedSession(operation.getContext().headers?.authorization)
  ) {
    clearAuthToken()
    // FE-474: the next person on this tab must not see this one's data. After
    // this request settles, so clearing doesn't cut it off mid-flight.
    setTimeout(() => void clearSessionCache(), 0)
  }

  const operationName = operation?.operationName ?? 'unknown'
  const operationType = operation?.query.definitions.find(
    (def) => def.kind === 'OperationDefinition',
  )
  const opType =
    operationType && operationType.kind === 'OperationDefinition'
      ? operationType.operation
      : undefined

  if (CombinedGraphQLErrors.is(error)) {
    for (const gqlError of error.errors) {
      captureApiError(gqlError, {
        flow: 'graphql',
        action: 'apollo_onError',
        source: 'graphql',
        url_or_operation: operationName,
        route: getCurrentRoute(),
        operation_type: opType,
      })
    }
    return
  }

  // No connection, or a server fault: recorded, and nobody is moved (FE-746).
  // The page that asked says what it could not load, with Try again.
  captureApiError(error, {
    flow: 'graphql',
    action: 'apollo_onError',
    source: 'graphql',
    url_or_operation: operationName,
    route: getCurrentRoute(),
    operation_type: opType,
  })
})

let wsClient: Client | null = null

/**
 * Subscriptions (Messages `threadItemAdded`) over graphql-ws. Lazy: the
 * socket opens with the first subscription; the JWT is read on every
 * connect. Browser only.
 */
function realtimeClient(): Client {
  if (!wsClient) {
    const httpUrl = `${process.env.NEXT_PUBLIC_GRAPHQL_URL}/graphql`
    wsClient = createClient({
      url: httpUrl.replace(/^http/, 'ws'),
      lazy: true,
      retryAttempts: Number.POSITIVE_INFINITY,
      connectionParams: () => {
        const token = getAuthToken()
        return token ? { Authorization: `Bearer ${token}` } : {}
      },
    })
  }
  return wsClient
}

/** Reconnect with the current token (sign-in, sign-out, account switch). */
export function restartRealtimeConnection() {
  wsClient?.terminate()
  wsClient = null
}

const realtimeLink = new GraphQLWsLink({
  // Created on first use so server rendering never opens a socket.
  subscribe: (...args: Parameters<Client['subscribe']>) =>
    realtimeClient().subscribe(...args),
  iterate: (...args: Parameters<Client['iterate']>) =>
    realtimeClient().iterate(...args),
  on: (...args: Parameters<Client['on']>) => realtimeClient().on(...args),
  terminate: () => realtimeClient().terminate(),
  dispose: () => realtimeClient().dispose(),
} as Client)

export const apolloClient = new ApolloClient({
  // Subscriptions skip the error link: a dropped socket opens again by itself,
  // so it is not a failed request to record.
  link: split(
    ({ query }) => isSubscriptionOperation(query),
    realtimeLink,
    from([errorLink, authLink, httpLink]),
  ),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          // Discovery pages (FE-201): one list per filter + sort; a page
          // fetched with `after` appends, a fresh query replaces.
          // Messages (FE-202): `before` loads older items (newest first).
          threadItems: {
            keyArgs: ['threadId'],
            merge(
              existing: readonly Reference[] | undefined,
              incoming: readonly Reference[],
              { args, readField },
            ) {
              if (!args?.before || !existing) return incoming
              const seen = new Set(existing.map((ref) => readField('id', ref)))
              return [
                ...existing,
                ...incoming.filter((ref) => !seen.has(readField('id', ref))),
              ]
            },
          },
          tasks: {
            keyArgs: ['filter', 'sort'],
            merge(
              existing: readonly Reference[] | undefined,
              incoming: readonly Reference[],
              { args, readField },
            ) {
              if (!args?.after || !existing) return incoming
              const seen = new Set(existing.map((ref) => readField('id', ref)))
              return [
                ...existing,
                ...incoming.filter((ref) => !seen.has(readField('id', ref))),
              ]
            },
          },
        },
      },
      // Profile has no id: combine partial loads (e.g. name + avatar) with the
      // full one instead of replacing it, which dropped phone and date of birth.
      Profile: { merge: true },
      // Same for an order's review state: My tasks loads `canSubmit` only,
      // task detail the reviews too. Replacing would drop one or the other.
      OrderReviewState: { merge: true },
      // Same for where a task is: `TaskCore` is public and asks for no address.
      // Replacing dropped it when `TaskCore` answered last, and with it every
      // list in memory that has the task: Back then loaded it again (FE-746).
      TaskLocation: { merge: true },
      // Same for a public profile: the prompt after Post a task asks only for
      // the worker's name and whether they can be asked.
      PublicUserProfile: { merge: true },
      WorkerProfileViewer: { merge: true },
    },
  }),
})

/**
 * Ends what this tab holds for the signed-in person (FE-474): every cached
 * result (exact task addresses, order snapshots, quotes, threads, `me`) and
 * the live-updates socket, which reconnects with whatever token is current;
 * and where they were in each list, and what they searched it for.
 * For log out, a session the API ended, and a sign-in as someone else.
 * Nothing is kept on disk, so a reload already starts clean. Never throws.
 */
export async function clearSessionCache(): Promise<void> {
  restartRealtimeConnection()
  clearPlaces()
  forgetListHrefs()
  try {
    await apolloClient.clearStore()
  } catch {
    // A query cut off by the clear rejects; there is nothing left to keep.
  }
}
