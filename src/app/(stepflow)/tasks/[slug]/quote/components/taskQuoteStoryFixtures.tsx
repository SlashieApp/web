import { WorkerSubscriptionStatus } from '@codegen/schema'
import type { Decorator } from '@storybook/nextjs-vite'
import { type ReactNode, useCallback } from 'react'
import { userEvent, within } from 'storybook/test'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import {
  storyDateInDays,
  storyImage,
} from '@/app/(stepflow)/stepflowStoryHelpers'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { withTaskDetailStory } from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryDecorator'
import {
  type TaskDetailStoryConfig,
  storyTaskDetail,
  storyTaskQuote,
} from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import type { TaskDetailRecord } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import type { TimeSlotDraft } from '@/utils/timeSlots'

import bag from '../i11n.json'

/** Where the story flows exit to (the task the quote is for). */
export const STORY_BACK_TO_TASK = '/tasks/task-detail-story-1'

/** Story `parameters` for a zh-HK URL; pair with {@link withQuoteZhHk}. */
export const QUOTE_ZH_HK = {
  nextjs: {
    navigation: { pathname: '/zh-hk/tasks/task-detail-story-1/quote' },
  },
}

/** Reads the locale from the story URL (see {@link QUOTE_ZH_HK}). */
export const withQuoteZhHk: Decorator = (Story) => (
  <LocaleProvider>
    <Story />
  </LocaleProvider>
)

/** An open task nobody has quoted yet, with a placeholder photo. */
export function quoteStoryTask(
  overrides: Partial<TaskDetailRecord> = {},
): TaskDetailRecord {
  return storyTaskDetail({
    images: [storyImage('#9ec5e8', 144)],
    quotes: [],
    ...overrides,
  })
}

/** Two valid proposed times inside the picker's window. */
export function quoteStorySlots(): TimeSlotDraft[] {
  return [
    { date: storyDateInDays(7), time: '09:00', durationMinutes: 120 },
    { date: storyDateInDays(8), time: '14:00', durationMinutes: null },
  ]
}

/** This worker's quote, waiting for an answer, with times the picker can show. */
export function quoteStorySentQuote(
  overrides: Parameters<typeof storyTaskQuote>[0] = {},
) {
  return storyTaskQuote({
    proposedSlots: [
      {
        id: 'slot-1',
        start: new Date(`${storyDateInDays(7)}T09:00:00`).toISOString(),
        end: new Date(`${storyDateInDays(7)}T11:00:00`).toISOString(),
      },
    ],
    ...overrides,
  })
}

export const QUOTE_STORY_MESSAGE =
  'Hi! I can do this on Saturday morning with my own drill and fixings. Happy to bring a spirit level and check the wall first.'

/** A free-plan worker who has used every free quote this month. */
export const LIMIT_REACHED_MEMBERSHIP = {
  planName: 'Free',
  subscriptionStatus: WorkerSubscriptionStatus.None,
  hasPro: false,
  cancelAtPeriodEnd: false,
  canceledAt: null,
  freeQuotesPerMonth: 5,
  quotesUsedThisMonth: 5,
  quotesRemainingThisMonth: 0,
  trialEndsAt: null,
  currentPeriodEnd: null,
  canStartTrial: true,
  canManageBilling: false,
  canUpgrade: true,
}

export type QuoteStoryForm = {
  /** Price in pence, as the provider keeps it for sending. */
  amountPence?: string
  message?: string
  slots?: TimeSlotDraft[]
}

type QuoteStoryOptions = {
  form?: QuoteStoryForm
  /** Changes the signed-in worker after the base decorator has seeded them. */
  me?: (me: MeSnapshot) => Partial<MeSnapshot>
  maxWidth?: string
}

/**
 * Seeds what the real provider keeps in state (the quote form) and, when
 * asked, adjusts the signed-in user. The base decorator writes the user in
 * a later effect, so the adjustment is re-applied whenever the store changes.
 */
function QuoteStorySeed({
  form,
  me,
  children,
}: Pick<QuoteStoryOptions, 'form' | 'me'> & { children: ReactNode }) {
  const { setQuoteAmountInput, setQuoteMessageInput, setQuoteSlots } =
    useTaskDetail()

  const seed = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      if (form?.amountPence) setQuoteAmountInput(form.amountPence)
      if (form?.message) setQuoteMessageInput(form.message)
      if (form?.slots) setQuoteSlots(form.slots)
      if (!me) return

      let last: MeSnapshot | null = null
      const apply = () => {
        const current = useUserStore.getState().me
        if (!current || current === last) return
        last = { ...current, ...me(current) } as MeSnapshot
        useUserStore.setState({ me: last })
      }
      apply()
      return useUserStore.subscribe(apply)
    },
    [form, me, setQuoteAmountInput, setQuoteMessageInput, setQuoteSlots],
  )

  return (
    <>
      <div ref={seed} hidden />
      {children}
    </>
  )
}

/**
 * The real task-detail provider (via `withTaskDetailStory`) for a worker on
 * an open, unquoted task, plus an optionally seeded quote form.
 */
export function withQuoteStory(
  config: Partial<TaskDetailStoryConfig> = {},
  { form, me, maxWidth = '100%' }: QuoteStoryOptions = {},
): Decorator {
  const base = withTaskDetailStory(
    { viewer: 'worker', task: quoteStoryTask(), ...config },
    { maxWidth },
  )
  return (Story, context) =>
    base(
      () => (
        <QuoteStorySeed form={form} me={me}>
          <Story />
        </QuoteStorySeed>
      ),
      context,
    )
}

/** Generous, so a loaded CI machine does not flake the play functions. */
const WAIT = { timeout: 3000 }

/** The price field: the figure on the form, named by the page's heading. */
export function findPriceField(
  canvasElement: HTMLElement,
  copy: typeof bag.en = bag.en,
) {
  return within(canvasElement).findByRole(
    'textbox',
    { name: copy.steps['quote.price'].title },
    WAIT,
  )
}

/** Types a price into the empty form. */
export async function typeQuotePrice(
  canvasElement: HTMLElement,
  price = '85',
  copy: typeof bag.en = bag.en,
) {
  await userEvent.type(await findPriceField(canvasElement, copy), price)
}
