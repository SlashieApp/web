'use client'

import type { ApolloClient } from '@apollo/client/core'
import { Box } from '@chakra-ui/react'
import type {
  MessageThreadQuery,
  MessageThreadQueryVariables,
  TaskCoreQuery,
  TaskQuery,
  ThreadFieldsFragment,
  ThreadItemFieldsFragment,
} from '@codegen/schema'
import type { Decorator } from '@storybook/nextjs-vite'

import {
  type StoryResponse,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'
import {
  storyMe,
  storyMembership,
  storyWorkerMe,
} from '@/app/(auth)/helpers/authStoryFixtures'
import Task from '@/app/(task)/tasks/[slug]/graphql/Task.gql'
import TaskCore from '@/app/(task)/tasks/[slug]/graphql/TaskCore.gql'
import {
  STORY_OWNER_ID,
  STORY_WORKER_ID,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import type { TaskDetailRecord } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import { taskQueryVariables } from '@/app/(task)/tasks/[slug]/helpers/taskQueryVariables'

import { InboxSearchProvider } from '../context/InboxSearchProvider'
import {
  MessagesContext,
  type MessagesContextValue,
  THREAD_PAGE_SIZE,
} from '../context/MessagesProvider'
import MessageThread from '../graphql/MessageThread.gql'
import { outboxStore } from '../helpers/outbox'
import { type MessagesViewer, messagesValue } from './messagesStoryFixtures'

export type MessagesStoryConfig = {
  /** Signed in as the task owner (Alex) or the booked worker (Jordan). */
  viewer?: MessagesViewer
  /** The viewer's account has Slashie Pro: Ask AI is theirs to open (FE-769). */
  pro?: boolean
  /** Inbox state for the messages context. */
  inbox?: Partial<MessagesContextValue>
  /** The open thread and its items (newest first, as the API returns them). */
  thread?: ThreadFieldsFragment
  items?: readonly ThreadItemFieldsFragment[]
  /**
   * What the open thread's request does: `loaded` reads the seeded thread,
   * `loading` never settles, `failed` errors, `forbidden` is the API's answer
   * for a conversation you're not in.
   */
  threadRequest?: 'loaded' | 'loading' | 'failed' | 'forbidden'
  /** The thread's task, loaded behind the header menu. */
  task?: TaskDetailRecord
  /**
   * What the task's next fetch answers, for a view that changes while the
   * thread is open: `task` is what shows first, then this.
   */
  taskNext?: TaskDetailRecord
  /** Canned answers by operation name (a mutation); anything else never resolves. */
  responses?: Record<string, StoryResponse>
  /** Fixed frame height for thread and screen stories. */
  height?: string
  maxW?: string
}

const TYPENAME_BY_FIELD: Record<string, string> = {
  thread: 'Thread',
  threads: 'Thread',
  lastItem: 'ThreadItem',
  threadItems: 'ThreadItem',
  sendMessage: 'ThreadItem',
  task: 'Task',
  otherParty: 'ThreadParty',
  author: 'ThreadParty',
  invitedWorker: 'ThreadInvitedWorker',
  quote: 'Quote',
  quotes: 'Quote',
  orders: 'Order',
  poster: 'User',
  actor: 'User',
  profile: 'Profile',
}

/**
 * Adds `__typename` the way the API would, so fragments and the cache can
 * match. Names that only label nested plain objects are not important; the
 * entities (`Thread`, `ThreadItem`, `Task`, `Quote`, `Order`) are.
 */
function addTypenames<T>(value: T, field = '', parentType = ''): T {
  if (Array.isArray(value)) {
    return value.map((item) => addTypenames(item, field, parentType)) as T
  }
  if (!value || typeof value !== 'object' || field === 'data') return value
  const typename =
    field === 'worker'
      ? parentType === 'User'
        ? 'Worker'
        : 'User'
      : (TYPENAME_BY_FIELD[field] ??
        field.charAt(0).toUpperCase() + field.slice(1))
  const entries = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      addTypenames(child, key, typename),
    ]),
  )
  // The root is a query result, not an entity.
  return (field ? { __typename: typename, ...entries } : entries) as T
}

/**
 * The task detail fixtures link remote photos, and the `Task` (viewer) query
 * needs `contactNumber`, which they omit. Stories load no remote images and
 * the header only needs the task's permissions, so photos are dropped.
 */
function forCache(task: TaskDetailRecord) {
  const profile = <P extends object | null | undefined>(p: P) =>
    p ? { contactNumber: null, ...p, avatarUrl: null } : p
  return {
    ...task,
    // The `Task` query asks for these (FE-507); the fixtures leave them off.
    quoteInvitations: task.quoteInvitations ?? null,
    viewerQuoteInvitation: task.viewerQuoteInvitation ?? null,
    // And these since FE-603 (the invitation count); without them the cached
    // task is incomplete and the thread's task never loads.
    quoteInvitationLimit: task.quoteInvitationLimit ?? null,
    quoteInvitationsLeft: task.quoteInvitationsLeft ?? null,
    images: [],
    poster: task.poster && {
      ...task.poster,
      profile: profile(task.poster.profile),
    },
    timeline: task.timeline.map((event) => ({
      ...event,
      actor: event.actor && {
        ...event.actor,
        profile: { ...event.actor.profile, avatarUrl: null },
      },
    })),
    quotes: task.quotes.map((quote) => ({
      ...quote,
      worker: quote.worker && {
        ...quote.worker,
        profile: profile(quote.worker.profile),
      },
    })),
  }
}

/**
 * A thread item as the query reads it: the fixtures leave `invitedWorker` off
 * every item that is not an invitation (BE-151), and a cached item without it
 * is incomplete, so the thread would never load.
 */
function forItemCache<T extends ThreadItemFieldsFragment | null | undefined>(
  item: T,
): T {
  if (!item) return item
  const invitedWorker =
    'invitedWorker' in item ? (item.invitedWorker ?? null) : null
  return { ...item, invitedWorker }
}

/** The server's answer to Send: the message as its own item, with typenames. */
export function sentMessageResponse(
  item: ThreadItemFieldsFragment,
): StoryResponse {
  return {
    kind: 'data',
    data: addTypenames({ sendMessage: forItemCache(item) }),
  }
}

/** What the thread query answers: the thread and its items, newest first. */
export function threadData(
  thread: ThreadFieldsFragment,
  items: readonly ThreadItemFieldsFragment[],
) {
  return addTypenames({
    thread: { ...thread, lastItem: forItemCache(thread.lastItem) },
    threadItems: items.map((item) => forItemCache(item)),
  })
}

function seed(client: ApolloClient, config: MessagesStoryConfig) {
  const { thread, items = [], task, threadRequest = 'loaded' } = config
  // The outbox is the tab's: each story starts with nothing waiting to send.
  outboxStore.clear()
  if (thread && threadRequest === 'loaded') {
    client.writeQuery<MessageThreadQuery, MessageThreadQueryVariables>({
      query: MessageThread,
      variables: { threadId: thread.id, first: THREAD_PAGE_SIZE },
      data: threadData(thread, items),
    })
  }
  if (task) {
    client.writeQuery<TaskCoreQuery>({
      query: TaskCore,
      variables: taskQueryVariables(task.id),
      data: addTypenames({ task: forCache(task) }),
    })
    client.writeQuery<TaskQuery>({
      query: Task,
      variables: taskQueryVariables(task.id),
      data: addTypenames({ task: forCache(task) }) as TaskQuery,
    })
  }
}

const owner = storyMe({
  id: STORY_OWNER_ID,
  email: 'alex@example.com',
  profile: { name: 'Alex Chen' },
})
const bookedWorker = storyWorkerMe({
  id: STORY_WORKER_ID,
  email: 'jordan@example.com',
  profile: { name: 'Jordan Lee' },
})

/**
 * Story-only Messages: the real messages context with fixture threads, the
 * inbox's search and filter state, a story-only Apollo client seeded with the
 * open thread (and its task, for the header menu), and the signed-in viewer.
 * Nothing reaches the network.
 */
export function messagesStory<TArgs>(
  config: MessagesStoryConfig = {},
): Decorator<TArgs>[] {
  const {
    viewer = 'owner',
    pro = false,
    inbox,
    height,
    maxW,
    threadRequest,
    taskNext,
  } = config
  const responses: Record<string, StoryResponse> = {
    ...config.responses,
    ...(threadRequest === 'failed' && {
      MessageThread: { kind: 'networkError' },
    }),
    ...(threadRequest === 'forbidden' && {
      MessageThread: { kind: 'graphqlError', code: 'FORBIDDEN' },
    }),
    ...(taskNext && {
      Task: {
        kind: 'data',
        data: addTypenames({ task: forCache(taskNext) }),
      },
    }),
  }
  const frame: Decorator<TArgs> = (Story) => (
    <MessagesContext.Provider value={messagesValue(inbox)}>
      <InboxSearchProvider>
        <Box
          display="flex"
          flexDirection="column"
          w="full"
          maxW={maxW}
          h={height}
          minH={0}
          bg="bg.surface"
        >
          <Story />
        </Box>
      </InboxSearchProvider>
    </MessagesContext.Provider>
  )
  const me = viewer === 'owner' ? owner : bookedWorker
  return [
    frame,
    withSession({
      me: pro ? { ...me, membership: storyMembership('active') } : me,
      seed: (client) => seed(client, config),
      responses,
    }),
  ]
}
