import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import {
  QUOTE_ZH_HK,
  quoteStoryTask,
  withQuoteStory,
  withQuoteZhHk,
} from '../../taskQuoteStoryFixtures'
import { TaskQuoteTaskDetailPanel } from './TaskQuoteTaskDetailPanel'

/** The task a quote is for: beside the form on laptops, above it on phones. */
const meta = {
  title: 'Quote flow/TaskQuoteTaskDetailPanel',
  component: TaskQuoteTaskDetailPanel,
  parameters: {
    layout: 'padded',
  },
} satisfies Meta<typeof TaskQuoteTaskDetailPanel>

export default meta
type Story = StoryObj<typeof meta>

const panel = (task: Parameters<typeof quoteStoryTask>[0] = {}) => [
  withQuoteStory({ task: quoteStoryTask(task) }, { maxWidth: '320px' }),
]

const LONG =
  'Need a worker to mount one large IKEA bookshelf and two floating shelves safely. The wall is plasterboard with a stud about 40cm from the corner, and fixings are supplied. Please bring your own drill and a spirit level, and remove all the packaging afterwards. Parking is available on the street outside.'

/** Laptops: plain words in the rail, no card. */
export const Rail: Story = { decorators: panel() }

/** Phones: a band under the header with a bottom rule. */
export const Band: Story = {
  args: { variant: 'band' },
  decorators: panel(),
  globals: { viewport: { value: 'mobile1' } },
}

/** Phones, a long description: two lines, and the rest behind Show more. */
export const BandLongText: Story = {
  args: { variant: 'band' },
  decorators: panel({
    title:
      'Mount a large bookshelf and two floating shelves on the living room wall',
    description: LONG,
  }),
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Show more' }),
    )
    await expect(
      canvas.getByRole('button', { name: 'Show less' }),
    ).toHaveAttribute('aria-expanded', 'true')
  },
}

/** A formatted description reads as formatted, never as its tags. */
export const FormattedDescription: Story = {
  decorators: panel({
    description:
      '<p>Mount <strong>one</strong> bookshelf.</p><ul><li>Fixings supplied</li><li>Bring a drill</li></ul>',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Bring a drill')).toBeVisible()
    await expect(canvasElement.textContent).not.toContain('<')
  },
}

/** The task has no description: a short line says so. */
export const NoDescription: Story = {
  decorators: panel({ description: '' }),
}

/** zh-HK: the date, the area note and the empty description. */
export const ZhHk: Story = {
  parameters: QUOTE_ZH_HK,
  decorators: [...panel({ description: '' }), withQuoteZhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('大概位置。預約後會顯示確切地址。'),
    ).toBeVisible()
    await expect(canvas.getByText('沒有提供描述。')).toBeVisible()
  },
}
