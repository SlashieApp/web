import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'

import { buildAchievementPanels } from '../../helpers/taskAchievements'
import { MyTasksActivityDetails } from './MyTasksActivityDetails'

const worker = {
  completedJobsCount: 2,
  categoryMix: [
    { category: 'CLEANING', count: 1 },
    { category: 'HANDYMAN', count: 1 },
  ],
  mostWorkedLocation: { label: 'Westminster', count: 1 },
  quotesThisMonth: 3,
  freeQuotesPerMonth: 5,
  streakWeeks: 2,
  agreedTotalsOnCompletedJobs: [{ amount: 0, currency: 'GBP' }],
}

const customer = {
  hostedCompletedCount: 0,
  categoryMix: [{ category: 'CLEANING', count: 1 }],
  mostUsedLocation: { label: 'Westminster', count: 1 },
  quotesReceived: 1,
  agreedTotalsOnCompletedJobs: [{ amount: 22, currency: 'GBP' }],
}

const allowance = { used: 3, cap: 5, unlimited: false }

/** The owner's activity in full: stats, a bar per category and the place. */
const meta = {
  title: 'My tasks/MyTasksActivityDetails',
  component: MyTasksActivityDetails,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: true,
      quoteAllowance: allowance,
      worker,
      customer,
    }),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '420px' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MyTasksActivityDetails>

export default meta
type Story = StoryObj<typeof meta>

/** A worker who also posts: both panels, each number once and in full. */
export const WorkerAndCustomer: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Worker')
    await canvas.findByText('Customer')
    for (const once of ['3 of 5', '2 weeks', '£0', '£22']) {
      await expect(canvas.getAllByText(once)).toHaveLength(1)
    }
    await expect(
      canvas.getAllByText('Agreed totals on completed jobs'),
    ).toHaveLength(2)
    await expect(canvas.queryByText(/Streak:|Quotes this month:/)).toBeNull()
  },
}

/** Only works, on the free plan: quotes used against the monthly allowance. */
export const WorkerFreePlan: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: false,
      quoteAllowance: allowance,
      worker,
      customer: null,
    }),
  },
}

/** A streak of one week is not "1 weeks". */
export const OneWeekStreak: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: false,
      quoteAllowance: allowance,
      worker: { ...worker, streakWeeks: 1 },
      customer: null,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('1 week')).toBeVisible()
    await expect(canvas.queryByText('1 weeks')).toBeNull()
  },
}

/** A 320 phone: a place name steps down to fit its tile, on one line. */
export const LongPlaceNarrow: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: false,
      showCustomer: true,
      quoteAllowance: allowance,
      worker: null,
      customer,
    }),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '288px' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const place = await within(canvasElement).findByText('Westminster')
    const style = getComputedStyle(place)
    await expect(style.fontSize).toBe('16px')
    await expect(place.getBoundingClientRect().height).toBeLessThan(
      2 * Number.parseFloat(style.lineHeight),
    )
  },
}

/** The same tile with a longer name, which has a smaller size to step down to. */
export const LongerPlaceNarrow: Story = {
  ...LongPlaceNarrow,
  args: {
    panels: buildAchievementPanels({
      showWorker: false,
      showCustomer: true,
      quoteAllowance: allowance,
      worker: null,
      customer: {
        ...customer,
        mostUsedLocation: { label: 'Rickmansworth', count: 1 },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    const place = await within(canvasElement).findByText('Rickmansworth')
    const style = getComputedStyle(place)
    await expect(style.fontSize).toBe('12px')
    await expect(place.getBoundingClientRect().height).toBeLessThan(
      2 * Number.parseFloat(style.lineHeight),
    )
  },
}

/** Only works, on Slashie Pro: the quotes tile says Unlimited. */
export const WorkerUnlimited: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: false,
      quoteAllowance: { used: null, cap: null, unlimited: true },
      worker,
      customer: null,
    }),
  },
}

/** A worker with no activity yet: the empty copy under the dashed stats. */
export const WorkerNoActivity: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: false,
      quoteAllowance: { used: null, cap: null, unlimited: false },
      worker: null,
      customer: null,
    }),
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(
      'Jobs you worked on show here once completed.',
    )
  },
}

/** Only posts tasks: hosted jobs, quotes received, place and totals. */
export const CustomerOnly: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: false,
      showCustomer: true,
      quoteAllowance: allowance,
      worker: null,
      customer,
    }),
  },
}

/** A customer with no activity yet: the empty copy. */
export const CustomerNoActivity: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: false,
      showCustomer: true,
      quoteAllowance: allowance,
      worker: null,
      customer: null,
    }),
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(
      'Tasks you posted show here once completed.',
    )
  },
}

/** No agreed totals yet: the agreed-totals line is left out. */
export const NoAgreedTotals: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: false,
      showCustomer: true,
      quoteAllowance: allowance,
      worker: null,
      customer: { ...customer, agreedTotalsOnCompletedJobs: null },
    }),
  },
}

const longCategory = 'Removals and heavy lifting'

/**
 * Eight kinds of work on a 320 phone: each has its name in full and its own
 * bar under it, as long as its share, hidden from screen readers.
 */
export const EightCategoriesNarrow: Story = {
  args: {
    panels: buildAchievementPanels({
      showWorker: true,
      showCustomer: false,
      quoteAllowance: allowance,
      worker: {
        ...worker,
        categoryMix: [
          { category: longCategory, count: 9 },
          { category: 'Furniture assembly', count: 4 },
          { category: 'Cleaning', count: 2 },
          { category: 'Gardening', count: 1 },
          { category: 'Painting', count: 1 },
          { category: 'Plumbing', count: 1 },
          { category: 'Tech setup', count: 1 },
          { category: 'Pet care', count: 1 },
        ],
      },
      customer: null,
    }),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '254px' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const name = await within(canvasElement).findByText(longCategory)
    await expect(name.scrollHeight).toBeLessThanOrEqual(name.clientHeight + 2)
    const bars = within(canvasElement).getAllByRole('progressbar', {
      hidden: true,
    })
    await expect(bars).toHaveLength(8)
    await expect(within(canvasElement).queryByRole('progressbar')).toBeNull()
    const row = bars[0].closest('[aria-hidden]')?.parentElement as HTMLElement
    await expect(row).toHaveTextContent(`${longCategory}9 · 45%`)
    await expect(bars[0].getBoundingClientRect().top).toBeGreaterThanOrEqual(
      name.getBoundingClientRect().bottom,
    )
    await expect(bars[0]).toHaveAttribute('aria-valuenow', '45')
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.clientWidth,
    )
  },
}

/** On a Chinese page the bars name the starter categories in Chinese (FE-755). */
export const CategoriesInChinese: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Cleaning in both panels; Handyman is not one of the starters.
    await expect(await canvas.findAllByText('清潔')).toHaveLength(2)
    await canvas.findByText('Handyman')
  },
}
