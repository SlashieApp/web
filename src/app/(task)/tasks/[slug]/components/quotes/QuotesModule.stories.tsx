import {
  QuoteStatus,
  TaskBookingStatus,
  TaskStatus,
  WorkerPrimaryCategory,
} from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  expectPhoneWidth,
  phone390,
} from '@/app/(dashboard)/components/ui/dialogSpacing.testing'
import { gapBeside, heightOf } from '@/ui/FormField/formGap.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import {
  STORY_WORKER_ID,
  storyPublicQuote,
  storyTaskDetail,
  storyTaskQuote,
} from '../../helpers/taskDetailStoryFixtures'
import { QuotesModule } from './QuotesModule'

/**
 * The task-detail Quotes module's states (approved contact sheet v2).
 * C1–C4 = customer/owner states, W1–W8 = visitor/worker states, less W7
 * (declined), which went with the Decline action (BE-113). State derives from
 * `getTaskDetailPermissions` + quote data seeded by the story decorator.
 * Anyone but the owner sees the other live quotes without who sent them
 * (FE-370).
 */
const meta = {
  title: 'Task detail/Quotes/QuotesModule',
  component: QuotesModule,
  tags: ['autodocs'],
} satisfies Meta<typeof QuotesModule>

export default meta
type Story = StoryObj<typeof meta>

const SIDEBAR = { maxWidth: '380px' }
const QUOTE_LIST = { maxWidth: '960px' }

const competitorA = storyTaskQuote({
  id: 'quote-a',
  workerUserId: 'worker-user-a',
  price: { amount: 95, currency: 'GBP' as never },
  message: 'I can assemble your wardrobe carefully and quickly.',
})

const competitorB = storyTaskQuote({
  id: 'quote-b',
  workerUserId: 'worker-user-b',
  price: { amount: 85, currency: 'GBP' as never },
  message: 'Happy to help with your build.',
  worker: {
    id: 'worker-user-b',
    profile: { name: 'Maria L.', avatarUrl: null },
    worker: { id: 'worker-profile-b', isVerified: false, title: null },
  } as never,
})

const competitorC = storyTaskQuote({
  id: 'quote-c',
  workerUserId: 'worker-user-c',
  price: { amount: 110, currency: 'GBP' as never },
  message: 'Experienced flat-pack specialist.',
  worker: {
    id: 'worker-user-c',
    profile: { name: 'Sam K.', avatarUrl: null },
    // On Unlimited with a title (BE-130).
    worker: {
      id: 'worker-profile-c',
      isVerified: true,
      title: WorkerPrimaryCategory.Carpentry,
    },
  } as never,
})

const myPendingQuote = storyTaskQuote({
  id: 'quote-mine',
  workerUserId: STORY_WORKER_ID,
  price: { amount: 90, currency: 'GBP' as never },
  message: 'I can assemble your wardrobe with care and attention.',
  status: QuoteStatus.Pending,
})

/** competitorA and B as anyone but the owner gets them: no worker (BE-105). */
const publicA = storyPublicQuote({
  id: 'quote-a',
  price: competitorA.price,
  message: competitorA.message,
})
const publicB = storyPublicQuote({
  id: 'quote-b',
  price: competitorB.price,
  message: competitorB.message,
})

/**
 * The other quotes, read-only and anonymous: "Worker" with a placeholder,
 * the price, times and message, and no name, photo or profile link.
 */
async function expectAnonymousRows(
  canvasElement: HTMLElement,
  prices: string[],
) {
  const canvas = within(canvasElement)
  await canvas.findByText('Quotes')
  await waitFor(() =>
    expect(canvas.getAllByText('Worker')).toHaveLength(prices.length),
  )
  for (const price of prices) await canvas.findByText(price)
  // The proposed times and when it was sent, on each row.
  await expect(canvas.getAllByText(/ Jun, \d{2}:\d{2}.* ago$/)).toHaveLength(
    prices.length,
  )
  expect(canvas.queryByRole('link')).toBeNull()
  expect(canvas.queryByRole('img')).toBeNull()
  expect(canvas.queryByText(/Jordan Lee|Maria L\.|Sam K\./)).toBeNull()
  expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
}

// ------------------------------------------------------------- customer

/** C1 · owner, no quotes: the section is hidden (renders nothing). */
export const C1CustomerEmpty: Story = {
  decorators: [
    withTaskDetailStory(
      { viewer: 'owner', task: storyTaskDetail({ quotes: [] }) },
      SIDEBAR,
    ),
  ],
}

/** C2 · owner, quotes: sort + list + Accept per pending card, with who sent each. */
export const C2CustomerList: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB, competitorC],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // It leads the page, so its heading is the count (FE-682).
    await canvas.findByRole('heading', { level: 2, name: '3 quotes' })
    expect(canvas.queryByText('Quotes')).toBeNull()
    await canvas.findByRole('link', { name: 'Maria L.' })
    await canvas.findByRole('link', { name: 'Sam K.' })
    await expect(
      canvas.getAllByRole('button', { name: 'Accept' }),
    ).toHaveLength(3)
    // BE-130: Sam's title (Unlimited) is a pill on his card; no one else has one.
    const titles = canvasElement.querySelectorAll('[data-worker-title]')
    await expect(titles).toHaveLength(1)
    await expect(titles[0]).toHaveTextContent('Carpenter')
    // Accept is the owner's only answer to a quote.
    expect(canvas.queryByRole('button', { name: 'Decline' })).toBeNull()
  },
}

/** C2 · owner, one quote: its heading says so, and there is nothing to sort. */
export const C2CustomerOneQuote: Story = {
  decorators: [
    withTaskDetailStory(
      { viewer: 'owner', task: storyTaskDetail({ quotes: [competitorA] }) },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { level: 2, name: '1 quote' })
    await canvas.findByRole('button', { name: 'Accept' })
    expect(canvas.queryByLabelText('Sort:')).toBeNull()
  },
}

/**
 * The sort is the shared Select with its "Sort:" label beside it (a list
 * control, not a form field): the label is a real `<label>` for the select, 8
 * from the shell, level with it, and the shell is the 44px touch target, at
 * most 220 wide, with the chevron the old raw select did not show. It shares
 * the heading's line, so the first quote starts higher (FE-682).
 */
async function expectSortControl(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const select = (await canvas.findByLabelText('Sort:')) as HTMLSelectElement
  const label = canvas.getByText('Sort:', { selector: 'label' })
  const shell = select.parentElement as HTMLElement

  await expect(select).toHaveValue('recommended')
  await expect(gapBeside(label, shell)).toBe(8)
  await expect(heightOf(shell)).toBe(44)
  await expect(shell.getBoundingClientRect().width).toBeLessThanOrEqual(220)
  const centre = (el: Element) => {
    const box = el.getBoundingClientRect()
    return box.top + box.height / 2
  }
  await expect(Math.abs(centre(label) - centre(shell))).toBeLessThan(1)
  const heading = canvas.getByRole('heading', { level: 2, name: '3 quotes' })
  await expect(Math.abs(centre(heading) - centre(shell))).toBeLessThan(1)
  // The chevron is drawn (it is not a native appearance), over the select.
  await expect(shell.querySelector('svg')).not.toBeNull()

  // The choice still works through the shared select: Price low-high lists
  // the three quotes cheapest first.
  await userEvent.selectOptions(select, 'price_low')
  await expect(select).toHaveValue('price_low')
  const prices = canvas
    .getAllByText(/^£\d+/)
    .map((el) => el.textContent?.trim())
  await expect(prices).toEqual(['£85', '£95', '£110'])
}

/** C2 · owner, three quotes: the sort row's label, gap, height and the choice. */
export const C2CustomerSortControl: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB, competitorC],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: ({ canvasElement }) => expectSortControl(canvasElement),
}

/** The same sort row at phone width. */
export const C2CustomerSortControlPhone: Story = {
  ...phone390,
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB, competitorC],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    expectPhoneWidth(canvasElement)
    await expectSortControl(canvasElement)
  },
}

/**
 * On a 390 phone the panel leaves its cards 34 less than the page. They still
 * keep the price at the right of the name, as on a laptop.
 */
export const C2CustomerListPhone: Story = {
  ...phone390,
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({ quotes: [competitorA, competitorB] }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    expectPhoneWidth(canvasElement)
    const canvas = within(canvasElement)
    const name = await canvas.findByRole('link', { name: 'Maria L.' })
    const price = canvas.getByText('£85')
    const [nameBox, priceBox] = [name, price].map((element) =>
      element.getBoundingClientRect(),
    )
    await expect(priceBox.left).toBeGreaterThan(nameBox.right)
    await expect(priceBox.top).toBeLessThan(nameBox.bottom)
  },
}

/**
 * C2 · owner, one quote closed (the booking ended early and the task is open
 * again): a neutral "Closed", no Accept for it, and the pending ones keep
 * theirs.
 */
export const C2CustomerClosedQuote: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [{ ...competitorB, status: QuoteStatus.Closed }, competitorA],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Closed')
    await expect(
      canvas.getAllByRole('button', { name: 'Accept' }),
    ).toHaveLength(1)
    expect(canvas.queryByText('CLOSED')).toBeNull()
  },
}

/**
 * C2 · owner, one quote from a suspended worker (BE-108): "Account
 * suspended", Accept off, and never Best match though it is the cheapest.
 * The other quotes stay as they were.
 */
export const C2CustomerSuspendedWorkerQuote: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [
            { ...competitorB, workerSuspended: true },
            competitorA,
            competitorC,
          ],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Account suspended')
    const accepts = canvas.getAllByRole('button', { name: 'Accept' })
    // Cheapest first: the suspended worker's £85 quote leads the list.
    await expect(accepts[0]).toBeDisabled()
    await expect(accepts[1]).toBeEnabled()
    await expect(canvas.queryByText('Best match')).toBeNull()
  },
}

/** Owner of a suspended task (BE-108): the quotes read-only, no Accept. */
export const C2CustomerTaskSuspended: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB],
          suspension: { bySlashie: true, posterSuspended: false },
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Maria L.' })
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

/** C3 · owner, partial cap: slots strip + mixed accepted/pending cards. */
export const C3CustomerSlotsFilled: Story = {
  render: () => <QuotesModule slotsCap={3} />,
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [
            { ...competitorA, status: QuoteStatus.Accepted },
            { ...competitorC, status: QuoteStatus.Accepted },
            competitorB,
          ],
        }),
      },
      QUOTE_LIST,
    ),
  ],
}

/**
 * C4 · owner, awarded: the booked quote says Accepted, and the others stay
 * PENDING (BE-113) with nothing to accept: only an open task can take a quote.
 */
export const C4CustomerAwarded: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          status: TaskStatus.Awarded,
          quotes: [
            { ...competitorA, status: QuoteStatus.Accepted },
            competitorB,
            competitorC,
          ],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Accepted')
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

// -------------------------------------------------------- visitor/worker

/** W1 · visitor, no quotes yet: nothing to list, so no section. */
export const W1Visitor: Story = {
  decorators: [
    withTaskDetailStory(
      { viewer: 'visitor', task: storyTaskDetail({ quotes: [] }) },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).queryByText('Quotes')).toBeNull(),
    )
  },
}

/** W1 · visitor, task open with quotes: every live quote, without who sent it. */
export const W1VisitorSeesQuotes: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'visitor',
        task: storyTaskDetail({ quotes: [publicA, publicB] }),
      },
      QUOTE_LIST,
    ),
  ],
  play: ({ canvasElement }) =>
    expectAnonymousRows(canvasElement, ['£95', '£85']),
}

/** W2 · signed in, no worker profile: the live quotes, without who sent them. */
export const W2NoWorkerProfile: Story = {
  decorators: [
    withTaskDetailStory(
      {
        // storyMe('owner') identity, but the task belongs to someone else:
        // an authenticated customer without a worker profile.
        viewer: 'customer',
        task: storyTaskDetail({
          poster: {
            id: 'someone-else',
            email: 'other@example.com',
            profile: { name: 'Sam Poster', avatarUrl: null },
          } as never,
          quotes: [publicA, publicB],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: ({ canvasElement }) =>
    expectAnonymousRows(canvasElement, ['£95', '£85']),
}

/** W3 · worker, no quotes yet: empty + Send a quote. */
export const W3WorkerEmpty: Story = {
  decorators: [
    withTaskDetailStory(
      { viewer: 'worker', task: storyTaskDetail({ quotes: [] }) },
      SIDEBAR,
    ),
  ],
}

/** W4 · worker, competitors exist: their quotes read-only, without who sent them. */
export const W4WorkerCompeting: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({ quotes: [publicA, publicB] }),
      },
      QUOTE_LIST,
    ),
  ],
  play: ({ canvasElement }) =>
    expectAnonymousRows(canvasElement, ['£95', '£85']),
}

/** W4 · even if a payload ever carried who sent them, the rows stay anonymous. */
export const W4NamesNeverShown: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({ quotes: [competitorB, competitorC] }),
      },
      QUOTE_LIST,
    ),
  ],
  play: ({ canvasElement }) =>
    expectAnonymousRows(canvasElement, ['£85', '£110']),
}

/** W5 · worker, own quote pending: the others listed; theirs is in the summary, not here. */
export const W5WorkerQuotePending: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({
          quotes: [myPendingQuote, publicA, publicB],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectAnonymousRows(canvasElement, ['£95', '£85'])
    expect(within(canvasElement).queryByText('£90')).toBeNull()
  },
}

/** W6 · worker, quote accepted: agreement lives on Booking, not this tab. */
export const W6WorkerAccepted: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({
          status: TaskStatus.Awarded,
          quotes: [{ ...myPendingQuote, status: QuoteStatus.Accepted }],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).queryByText('Quotes')).toBeNull(),
    )
  },
}

/**
 * W4 · worker whose quote is closed (the booking ended early and the task is
 * open again): the other live quotes, not theirs, and no status text.
 */
export const W4WorkerQuoteClosed: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({
          quotes: [{ ...myPendingQuote, status: QuoteStatus.Closed }, publicA],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectAnonymousRows(canvasElement, ['£95'])
    expect(within(canvasElement).queryByText('Closed')).toBeNull()
    expect(within(canvasElement).queryByText('CLOSED')).toBeNull()
  },
}

/**
 * W8 · someone else was booked: the worker's quote stays PENDING (BE-113) and
 * the API sends only their own, so the section goes, with no empty heading or
 * count.
 */
export const W8WorkerTaskFull: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({
          status: TaskStatus.Awarded,
          bookingStatus: TaskBookingStatus.Booked,
          quotes: [myPendingQuote],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).queryByText('Quotes')).toBeNull(),
    )
    expect(within(canvasElement).queryByText('0')).toBeNull()
  },
}

/** Signed out, task no longer open: no quotes come back, so no section. */
export const VisitorTaskBooked: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'visitor',
        task: storyTaskDetail({
          status: TaskStatus.Awarded,
          bookingStatus: TaskBookingStatus.Booked,
          quotes: [],
        }),
      },
      SIDEBAR,
    ),
  ],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).queryByText('Quotes')).toBeNull(),
    )
  },
}

// ------------------------------------------------------------ accept flow

/** The accept confirmation portals to the page, outside the story canvas. */
const page = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body)

/** C2 · owner presses Accept: pick one of the worker's times, then confirm. */
export const C2AcceptPickATime: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB, competitorC],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const [accept] = await within(canvasElement).findAllByRole('button', {
      name: 'Accept',
    })
    await userEvent.click(accept)
    const dialog = page(canvasElement)
    await dialog.findByText('Pick a time')
    await dialog.findByText('The time you pick becomes the booking.')
  },
}

/** C2 · every time the worker offered has passed: the dialog says to ask again. */
export const C2AcceptNoFutureTimes: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [
            {
              ...competitorA,
              proposedSlots: [
                {
                  id: 'slot-past',
                  start: '2020-01-01T09:00:00.000Z',
                  end: null,
                },
              ],
            },
          ],
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const accept = await within(canvasElement).findByRole('button', {
      name: 'Accept',
    })
    await userEvent.click(accept)
    await page(canvasElement).findByText(
      "All of this worker's times have passed. Ask them to send a new quote.",
    )
  },
}

// ------------------------------------------------- asked to quote (FE-507)

const ASKED = [
  {
    workerUserId: '64b7f0c2a1d3e4f5a6b7c8d1',
    name: 'Priya Shah',
    avatarUrl: null,
    createdAt: '2026-06-02T10:00:00.000Z',
  },
  {
    workerUserId: '64b7f0c2a1d3e4f5a6b7c8d2',
    name: 'Tom Hughes',
    avatarUrl: null,
    createdAt: '2026-06-01T10:00:00.000Z',
  },
]

/** The group rows: each a link to the worker's profile, "No quote yet" under the name. */
async function expectAskedGroup(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await canvas.findByText('Asked to quote')
  const priya = await canvas.findByRole('link', {
    name: 'View profile for Priya Shah',
  })
  await expect(priya).toHaveAttribute(
    'href',
    expect.stringContaining('/profile/64b7f0c2a1d3e4f5a6b7c8d1'),
  )
  await expect(canvas.getAllByText('No quote yet')).toHaveLength(ASKED.length)
  return canvas
}

/** Owner, quotes and workers asked: the group sits after the quotes. */
export const AskedAfterTheQuotes: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [competitorA, competitorB],
          quoteInvitations: ASKED,
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = await expectAskedGroup(canvasElement)
    const lastQuote = canvas.getAllByRole('button', { name: 'Accept' }).at(-1)
    const heading = canvas.getByText('Asked to quote')
    await expect(
      (lastQuote?.compareDocumentPosition(heading) ?? 0) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  },
}

/** Owner, nobody has quoted yet: the section stays, with the group under the empty line. */
export const AskedWithNoQuotesYet: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({ quotes: [], quoteInvitations: ASKED }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = await expectAskedGroup(canvasElement)
    await expect(
      canvas.getByText('Workers can send quotes while your task is open.'),
    ).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

/** Owner, none asked: no group, and with no quotes the section stays hidden as before. */
export const NoneAsked: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({ quotes: [], quoteInvitations: [] }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Asked to quote')).toBeNull()
    await expect(within(canvasElement).queryByText('Quotes')).toBeNull()
  },
}

/** Nobody but the owner gets the list: the API sends null, and a worker sees no group. */
export const AskedNotShownToWorkers: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'worker',
        task: storyTaskDetail({
          quotes: [publicA],
          quoteInvitations: ASKED,
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Quotes')
    await expect(within(canvasElement).queryByText('Asked to quote')).toBeNull()
  },
}

/**
 * Without Slashie Pro (FE-603): one worker per task. Once that one is asked
 * the group says so, and what Pro gives.
 */
export const AskedCountAtTheFreeLimit: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({
          quotes: [],
          quoteInvitations: ASKED.slice(0, 1),
          quoteInvitationLimit: 1,
          quoteInvitationsLeft: 0,
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Asked to quote')
    const usage = canvasElement.querySelector(
      '[data-asked-usage]',
    ) as HTMLElement
    await expect(usage).toHaveTextContent(
      '1 of 1 asked. With Slashie Pro you can ask up to 30 workers per task.',
    )
  },
}

/** With Slashie Pro: 30 per task, and no line about Pro. */
export const AskedCountWithPro: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        pro: true,
        task: storyTaskDetail({
          quotes: [],
          quoteInvitations: ASKED,
          quoteInvitationLimit: 30,
          quoteInvitationsLeft: 28,
        }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Asked to quote')
    const usage = canvasElement.querySelector(
      '[data-asked-usage]',
    ) as HTMLElement
    await expect(usage).toHaveTextContent('2 of 30 asked.')
    await expect(usage).not.toHaveTextContent('Slashie Pro')
  },
}

/** The API said nothing about the limit (an older reply): no count line. */
export const AskedWithNoCount: Story = {
  decorators: [
    withTaskDetailStory(
      {
        viewer: 'owner',
        task: storyTaskDetail({ quotes: [], quoteInvitations: ASKED }),
      },
      QUOTE_LIST,
    ),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Asked to quote')
    await expect(canvasElement.querySelector('[data-asked-usage]')).toBeNull()
  },
}

/** Phone: the rows fit 390 wide. */
export const AskedPhone: Story = {
  ...AskedAfterTheQuotes,
  ...phone390,
  play: async ({ canvasElement }) => {
    await expectAskedGroup(canvasElement)
    expectPhoneWidth(canvasElement)
  },
}

/** The group at each width: inside the card, rows 44 or taller, nothing wider than the window. */
async function expectAskedFits(canvasElement: HTMLElement, width: number) {
  const canvas = await expectAskedGroup(canvasElement)
  // The group's own rows (the quote rows above have their own avatar links).
  const group = canvas.getByRole('region', { name: 'Asked to quote' })
  const rows = within(group).getAllByRole('link')
  const card = canvasElement.querySelector('#task-quotes') as HTMLElement
  const cardBox = card.getBoundingClientRect()
  for (const row of rows) {
    const box = row.getBoundingClientRect()
    await expect(box.height).toBeGreaterThanOrEqual(44)
    await expect(box.left).toBeGreaterThanOrEqual(cardBox.left)
    await expect(box.right).toBeLessThanOrEqual(cardBox.right + 0.5)
  }
  await expect(cardBox.right).toBeLessThanOrEqual(width)
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
}

const askedOnTheLines = (width: number): Story => ({
  ...AskedAfterTheQuotes,
  ...viewportAt(width),
  play: ({ canvasElement }) => expectAskedFits(canvasElement, width),
})
export const AskedAt390: Story = askedOnTheLines(390)
export const AskedAt820: Story = askedOnTheLines(820)
export const AskedAt1024: Story = askedOnTheLines(1024)
export const AskedAt1366: Story = askedOnTheLines(1366)
