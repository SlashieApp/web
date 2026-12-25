import { QuoteStatus, TaskStatus } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { expectGateCard } from '@/app/(stepflow)/stepFlowPageRules.testing'
import {
  desktop1280,
  gapBelowContent,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { withTaskDetailPending } from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryExtras'
import { storyTaskQuote } from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { formSpace } from '@/theme/styles'
import { gapBelow, heightOf } from '@/ui/FormField/formGap.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { TaskQuoteFlow } from './TaskQuoteFlow'
import {
  LIMIT_REACHED_MEMBERSHIP,
  QUOTE_ZH_HK,
  STORY_BACK_TO_TASK,
  findPriceField,
  quoteStorySentQuote,
  quoteStoryTask,
  withQuoteStory,
  withQuoteZhHk,
} from './taskQuoteStoryFixtures'

/**
 * A gate in front of the quote form, read the way the spec does (FE-481): the
 * title, the description 8 under it, the summary card 24 under that, and the
 * action 20 under the card, 48 tall. The gate is the centred status card (R6).
 */
async function expectGateSpacing(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const title = await canvas.findByRole('heading', { level: 1 })
  // The gate is the status card: its actions (a form column) follow the header.
  const card = canvas.getByRole('region', { name: title.textContent ?? '' })
  // The text block holds the title (in its own wrapper) and the description.
  const description = title.parentElement?.nextElementSibling as HTMLElement
  const column = (card.lastElementChild as HTMLElement)
    .firstElementChild as HTMLElement
  const [summary, action] = [...column.children] as HTMLElement[]
  await expect(gapBelow(title, description)).toBe(formSpace.titleToSubtitle)
  await expect(gapBelow(description, summary)).toBe(formSpace.headerToBody)
  await expect(gapBelow(summary, action as HTMLElement)).toBe(
    formSpace.fieldGap,
  )
  const links = within(column).getAllByRole('link')
  const main = links[links.length - 1] as HTMLElement
  await expect(heightOf(main)).toBe(formSpace.controlHeight)
  return { column, summary, action: action as HTMLElement, main }
}

const meta: Meta<typeof TaskQuoteFlow> = {
  title: 'Quote flow/TaskQuoteFlow',
  component: TaskQuoteFlow,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta
type Story = StoryObj<typeof meta>

/** Worker who has not quoted yet: the empty form, "Send quote". */
export const Default: Story = {
  decorators: [withQuoteStory({ viewer: 'worker' })],
}

/**
 * Worker with a pending quote: the form has their price, times and message in
 * it, the chosen day in view, "Update quote", and Withdraw. Nothing has changed
 * yet, so Close leaves without a question.
 */
export const ExistingQuote: Story = {
  decorators: [
    withQuoteStory({
      viewer: 'worker',
      task: quoteStoryTask({ quotes: [quoteStorySentQuote()] }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await findPriceField(canvasElement)).toHaveValue('£85')
    await expect(
      canvas.getByRole('textbox', { name: 'Message to customer' }),
    ).toHaveValue('I can do this Saturday morning with my own tools.')
    await expect(
      canvas.getByRole('button', { name: 'Update quote' }),
    ).toBeVisible()
    const day = canvas.getByRole('button', { pressed: true })
    const strip = day.closest('fieldset') as HTMLElement
    await expect(day.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      strip.getBoundingClientRect().left,
    )
    await expect(day.getBoundingClientRect().right).toBeLessThanOrEqual(
      strip.getBoundingClientRect().right,
    )
  },
}

/**
 * Form spacing (FE-481): Withdraw is a line of text in the form stack, 20 under
 * the form (a field group, like any other). Its 44px hit area grows into the
 * gaps around it, so it adds no space.
 */
export const WithdrawSpacing: Story = {
  ...desktop1280,
  decorators: [
    withQuoteStory({
      viewer: 'worker',
      task: quoteStoryTask({ quotes: [quoteStorySentQuote()] }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const withdraw = await canvas.findByRole('button', {
      name: 'Withdraw quote',
    })
    const content = withdraw.previousElementSibling as HTMLElement
    await expect(gapBelowContent(content, withdraw)).toBe(formSpace.fieldGap)
    await expect(heightOf(withdraw)).toBeGreaterThanOrEqual(44)
  },
}

/** Withdraw asks first, in the dialog task detail uses: nothing is withdrawn yet. */
export const WithdrawAsks: Story = {
  decorators: [
    withQuoteStory({
      viewer: 'worker',
      task: quoteStoryTask({ quotes: [quoteStorySentQuote()] }),
    }),
  ],
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Withdraw quote',
      }),
    )
    const dialog = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', {
        name: 'Withdraw your quote?',
      }),
    )
    await dialog.findByText('The customer won’t see it any more.')
    await dialog.findByRole('button', { name: 'Keep quote' })
  },
}

/** Worker whose earlier quote closed (the booking ended and the task is open again): they can send a new one. */
export const QuoteClosed: Story = {
  decorators: [
    withQuoteStory({
      viewer: 'worker',
      task: quoteStoryTask({
        quotes: [storyTaskQuote({ status: QuoteStatus.Closed })],
      }),
    }),
  ],
}

/** The card for what could not be loaded, whose Try again asks once more. */
async function expectCouldNotLoad(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await expect(
    await canvas.findByRole('heading', { name: 'Couldn’t load this task' }),
  ).toBeVisible()
  await expect(
    canvas.getByRole('link', { name: 'Back to task' }),
  ).toHaveAttribute('href', STORY_BACK_TO_TASK)
  await expect(canvas.queryByText(/worker profile/i)).toBeNull()
  await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
  await waitFor(() =>
    expect(
      canvas.queryByRole('heading', { name: 'Couldn’t load this task' }),
    ).toBeNull(),
  )
}

/**
 * A worker whose account did not load (FE-746): the page says so, where it used
 * to ask them to create the worker profile they already have.
 */
export const AccountLoadFailed: Story = {
  decorators: [withTaskDetailPending('accountError')],
  play: ({ canvasElement }) => expectCouldNotLoad(canvasElement),
}

/** Their own quote did not load: the page can't tell a new one from a change. */
export const OwnQuoteLoadFailed: Story = {
  decorators: [withTaskDetailPending('viewerError')],
  play: ({ canvasElement }) => expectCouldNotLoad(canvasElement),
}

/** The server could not ask for the task, and neither can the page. */
export const TaskLoadFailed: Story = {
  decorators: [withTaskDetailPending('error')],
  play: ({ canvasElement }) => expectCouldNotLoad(canvasElement),
}

/** The page asked for the task itself, and there is none. */
export const TaskMissing: Story = {
  decorators: [withQuoteStory({ viewer: 'worker', task: undefined })],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', {
        name: 'Task not found',
      }),
    ).toBeVisible()
  },
}

/** Signed out: the gate asks them to log in, with the task summary above. */
export const SignedOut: Story = {
  decorators: [withQuoteStory({ viewer: 'visitor' })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('Log in to send a quote for this task.'),
    ).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Log in' })).toBeVisible()
  },
}

/** Signed out, in zh-HK. */
export const SignedOutZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  decorators: [withQuoteStory({ viewer: 'visitor' }), withQuoteZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('登入後即可為此任務傳送報價。'),
    ).toBeVisible()
    await expect(canvas.getByRole('link', { name: '登入' })).toBeVisible()
  },
}

/** Signed out: title, 8, description, 24, summary, 20, Log in (48 tall). */
export const SignedOutSpacing: Story = {
  decorators: [withQuoteStory({ viewer: 'visitor' })],
  play: async ({ canvasElement }) => {
    await expectGateSpacing(canvasElement)
  },
}

/** R6: the signed-out gate is the 448 card, on a phone and on a wide desktop. */
export const SignedOutCardPhone: Story = {
  decorators: [withQuoteStory({ viewer: 'visitor' })],
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectGateCard(canvasElement, 390)
  },
}

export const SignedOutCardDesktopWide: Story = {
  decorators: [withQuoteStory({ viewer: 'visitor' })],
  ...viewportAt(1920),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectGateCard(canvasElement, 1920)
  },
}

/** Signed in without a worker profile: the gate offers to create one. */
export const NoWorkerProfile: Story = {
  decorators: [withQuoteStory({ viewer: 'nonWorker' })],
}

/** No worker profile: the same gaps, the action 48 tall. */
export const NoWorkerProfileSpacing: Story = {
  decorators: [withQuoteStory({ viewer: 'nonWorker' })],
  play: async ({ canvasElement }) => {
    await expectGateSpacing(canvasElement)
  },
}

/** Worker with an unverified email: the gate points them to their inbox. */
export const EmailNotVerified: Story = {
  decorators: [
    withQuoteStory(
      { viewer: 'worker' },
      { me: () => ({ emailVerified: false }) },
    ),
  ],
}

/**
 * Still to do: finish the worker profile, get past this month's limit and,
 * unless `emailVerified`, verify the email.
 */
const withChecksLeft = (emailVerified: boolean) =>
  withQuoteStory(
    { viewer: 'worker' },
    {
      me: ({ worker }) => ({
        emailVerified,
        membership: LIMIT_REACHED_MEMBERSHIP,
        worker: worker && {
          ...worker,
          setupProgress: {
            currentSubStep: 'services.skills',
            completedSubSteps: ['profile.details', 'profile.bio'],
            isComplete: false,
          },
        },
      }),
    },
  )

/**
 * All three checks to do: the email comes first, as in the app (FE-686). Check
 * inbox brings them back to this page, for the next check.
 */
export const EmailComesFirst: Story = {
  decorators: [withChecksLeft(false)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Verify your email' })
    await expect(
      canvas.getByRole('link', { name: 'Check inbox' }),
    ).toHaveAttribute(
      'href',
      `/verify-email/sent?next=${encodeURIComponent(`${STORY_BACK_TO_TASK}/quote`)}`,
    )
  },
}

/** Then the worker profile: nobody is asked to pay for Pro before it is done. */
export const WorkerProfileComesSecond: Story = {
  decorators: [withChecksLeft(true)],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Create worker profile' })
    await expect(
      canvas.queryByRole('link', { name: 'Go unlimited' }),
    ).toBeNull()
  },
}

/** Unverified email: the same gaps, the action 48 tall. */
export const EmailNotVerifiedSpacing: Story = {
  decorators: [
    withQuoteStory(
      { viewer: 'worker' },
      { me: () => ({ emailVerified: false }) },
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectGateSpacing(canvasElement)
  },
}

const withLimitReached = withQuoteStory(
  { viewer: 'worker' },
  {
    // The account's Slashie Pro (BE-145).
    me: () => ({ membership: LIMIT_REACHED_MEMBERSHIP }),
  },
)

/** Worker out of free quotes this month: the paywall replaces the form. */
export const QuoteLimitReached: Story = {
  decorators: [withLimitReached],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText(
        'You’ve used this month’s free quotes. Quotes you’ve already sent stay editable.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Go unlimited' }),
    ).toHaveAttribute('href', '/billing')
  },
}

/**
 * Out of free quotes: the same header gaps, and the paywall card is a form
 * column too: its sentence is 20 above Go unlimited, which is 48 tall.
 */
export const QuoteLimitReachedSpacing: Story = {
  decorators: [withLimitReached],
  play: async ({ canvasElement }) => {
    const { action, main } = await expectGateSpacing(canvasElement)
    const sentence = within(action).getByText(/free quotes/)
    await expect(gapBelow(sentence, main)).toBe(formSpace.bodyToAction)
  },
}

/** R6: the paywall sits inside the same 448 card. */
export const QuoteLimitReachedCard: Story = {
  decorators: [withLimitReached],
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectGateCard(canvasElement, 1366)
  },
}

/** Out of free quotes, but this task already has their quote: editing it is free. */
export const QuoteLimitReachedEditing: Story = {
  decorators: [
    withQuoteStory(
      {
        viewer: 'worker',
        task: quoteStoryTask({ quotes: [quoteStorySentQuote()] }),
      },
      { me: () => ({ membership: LIMIT_REACHED_MEMBERSHIP }) },
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Withdraw quote' })
    await expect(
      canvas.queryByRole('link', { name: 'Go unlimited' }),
    ).toBeNull()
  },
}

/** Out of free quotes, in zh-HK. */
export const QuoteLimitReachedZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  decorators: [withLimitReached, withQuoteZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('你已用完本月的免費報價。已傳送的報價仍可修改。'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: '升級為無限報價' }),
    ).toHaveAttribute('href', '/zh-hk/billing')
    await expect(canvas.getByRole('link', { name: '返回任務' })).toBeVisible()
  },
}

/** A card that says why this person can't quote, with one way on: the task. */
async function expectRefusal(canvasElement: HTMLElement, title: string) {
  const canvas = within(canvasElement)
  await canvas.findByRole('heading', { level: 1, name: title })
  await expect(
    canvas.getByRole('link', { name: 'Back to task' }),
  ).toHaveAttribute('href', STORY_BACK_TO_TASK)
  await expect(canvas.queryByRole('textbox')).toBeNull()
}

/** The customer opens their own task's quote link. */
export const OwnTask: Story = {
  decorators: [withQuoteStory({ viewer: 'owner' })],
  play: ({ canvasElement }) =>
    expectRefusal(canvasElement, 'You posted this task'),
}

const awarded = quoteStoryTask({
  status: TaskStatus.Awarded,
  quotes: [
    storyTaskQuote({
      id: 'quote-other',
      workerUserId: 'worker-detail-2',
      status: QuoteStatus.Accepted,
    }),
  ],
})

/** Booked with someone else: it says so, where it used to send them back without a word. */
export const TaskNoLongerOpen: Story = {
  decorators: [withQuoteStory({ viewer: 'worker', task: awarded })],
  play: ({ canvasElement }) =>
    expectRefusal(canvasElement, 'This task is not accepting quotes'),
}

/** A closed task tells a visitor before asking them to log in for nothing. */
export const TaskNoLongerOpenSignedOut: Story = {
  decorators: [withQuoteStory({ viewer: 'visitor', task: awarded })],
  play: async ({ canvasElement }) => {
    await expectRefusal(canvasElement, 'This task is not accepting quotes')
    await expect(
      within(canvasElement).queryByRole('link', { name: 'Log in' }),
    ).toBeNull()
  },
}

/** Their quote was accepted: it can't be edited, and the booking is on the task. */
export const QuoteAccepted: Story = {
  decorators: [
    withQuoteStory({
      viewer: 'worker',
      task: quoteStoryTask({
        status: TaskStatus.Awarded,
        quotes: [quoteStorySentQuote({ status: QuoteStatus.Accepted })],
      }),
    }),
  ],
  play: ({ canvasElement }) =>
    expectRefusal(canvasElement, 'Your quote was accepted'),
}

/** The same card in zh-HK. */
export const TaskNoLongerOpenZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  decorators: [
    withQuoteStory({ viewer: 'worker', task: awarded }),
    withQuoteZhHk,
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '此任務不再接受報價' })
    await expect(canvas.getByRole('link', { name: '返回任務' })).toBeVisible()
  },
}
