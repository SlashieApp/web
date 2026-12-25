import { ApolloProvider } from '@apollo/client/react'
import { OrderPartyRole, OrderStatus } from '@codegen/schema'
import type { Decorator } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  type StoryResponse,
  createStoryApolloClient,
} from '@/app/(auth)/helpers/authStoryDecorator'
import {
  TaskDetailContext,
  type TaskDetailContextValue,
} from '@/app/(task)/tasks/[slug]/context/TaskDetailContext'
import { getTaskDetailPermissions } from '@/app/(task)/tasks/[slug]/helpers/getTaskDetailPermissions'
import {
  type TaskDetailStoryViewer,
  storyMe,
  storyTaskDetail,
  storyTaskOrder,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'

export type ReviewStoryConfig = {
  viewer?: TaskDetailStoryViewer
  /** Changes to the task, e.g. a reopened task's own bookings. */
  task?: Parameters<typeof storyTaskDetail>[0]
  /** Status of the viewer's order; `null` for no order at all. */
  orderStatus?: OrderStatus | null
  /** The task is still loading for the viewer. */
  pending?: boolean
  /** The task could not be loaded: the connection dropped. */
  taskFailed?: boolean
  /**
   * The server drew the task, and what is the viewer's own could not be loaded:
   * their bookings, or their account.
   */
  viewerFailed?: boolean
  /** Try again on a task that could not be loaded. */
  refetch?: () => void
  orderReview?: Partial<TaskDetailContextValue['orderReview']>
  /**
   * What the API answers, by operation (`CreateReview`, `UpdateReview`,
   * `OrderReviewState`). Anything else never answers.
   */
  responses?: Record<string, StoryResponse>
  /**
   * Frozen by a suspension (BE-108): the task is suspended, or the other
   * person on the booking is.
   */
  suspended?: 'task' | 'counterparty'
}

export const REVIEW_STORY_COMMENT =
  'Clear about the time and left the place tidy.'

/** Story `parameters` for a zh-HK URL; pair with {@link withReviewZhHk}. */
export const REVIEW_ZH_HK = {
  nextjs: {
    navigation: { pathname: '/zh-hk/tasks/task-detail-story-1/review' },
  },
}

/** Reads the locale from the story URL (see {@link REVIEW_ZH_HK}). */
export const withReviewZhHk: Decorator = (Story) => (
  <LocaleProvider>
    <Story />
  </LocaleProvider>
)

const HOUR_MS = 60 * 60 * 1000

/** A review the viewer already left, `hoursAgo` hours back (editable for 48). */
export function storyViewerReview(
  hoursAgo: number,
  overrides: { stars?: number; comment?: string } = {},
) {
  return {
    id: 'review-story-1',
    stars: 4,
    comment: REVIEW_STORY_COMMENT,
    createdAt: new Date(Date.now() - hoursAgo * HOUR_MS).toISOString(),
    ...overrides,
  }
}

/**
 * The slice of the task-detail context the review screen reads. The real
 * provider also queries the review state, which a story cannot answer, so
 * the context is built statically; anything else it is asked for is
 * `undefined` and would show up as a failing story.
 */
function reviewStoryContext({
  viewer = 'customer',
  task: taskChanges = {},
  orderStatus = OrderStatus.Completed,
  pending = false,
  taskFailed = false,
  viewerFailed = false,
  refetch = () => {},
  orderReview = {},
  suspended,
}: ReviewStoryConfig): TaskDetailContextValue {
  const task = storyTaskDetail({
    suspension:
      suspended === 'task' ? { bySlashie: true, posterSuspended: false } : null,
    ...taskChanges,
  })
  const me = viewer === 'visitor' ? null : storyMe(viewer)
  const myOrder = orderStatus
    ? storyTaskOrder({
        status: orderStatus,
        counterpartySuspension:
          suspended === 'counterparty'
            ? {
                role: OrderPartyRole.Worker,
                name: 'Jordan Lee',
                canReopen: false,
              }
            : null,
      })
    : null
  const isAuthenticated = viewer !== 'visitor'
  return {
    taskId: task.id,
    task: taskFailed ? null : task,
    error: taskFailed ? new TypeError('Failed to fetch') : null,
    refetch,
    me,
    myOrder: taskFailed || viewerFailed ? null : myOrder,
    pending,
    isAuthenticated,
    statusReady: !viewerFailed,
    viewerLoadFailed: viewerFailed,
    permissions: getTaskDetailPermissions({
      task,
      myOrder: viewerFailed ? null : myOrder,
      me,
      myQuote: null,
      isAuthenticated,
    }),
    orderReview: {
      canSubmit: true,
      viewerReview: null,
      counterpartyReview: null,
      failed: false,
      loading: false,
      refetch: async () => {},
      ...orderReview,
    },
  } as unknown as TaskDetailContextValue
}

/** Static task-detail context plus a story-only Apollo client for the review mutations. */
export function withReviewStory(config: ReviewStoryConfig = {}): Decorator {
  const client = createStoryApolloClient({
    responses: config.responses,
  })
  const value = reviewStoryContext(config)
  return (Story) => (
    <ApolloProvider client={client}>
      <TaskDetailContext.Provider value={value}>
        <Story />
      </TaskDetailContext.Provider>
    </ApolloProvider>
  )
}

/** Generous, so a loaded CI machine does not flake the play functions. */
const WAIT = { timeout: 3000 }

/** Taps a star, and waits for the comment that slides open under it. */
export async function rate(canvasElement: HTMLElement, stars: number) {
  const canvas = within(canvasElement)
  await userEvent.click(
    await canvas.findByRole('radio', { name: `${stars} out of 5 stars` }, WAIT),
  )
  const comment = await canvas.findByRole('textbox', undefined, WAIT)
  await waitFor(() => expect(comment).toBeVisible())
  return comment
}

/** A star, a comment, and the button pressed. */
export async function rateAndPost(
  canvasElement: HTMLElement,
  comment = REVIEW_STORY_COMMENT,
) {
  const field = await rate(canvasElement, 5)
  if (comment) await userEvent.type(field, comment)
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: 'Post review' }),
  )
}
