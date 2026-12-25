import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ReactNode, useState } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { phone390 } from '@/app/(dashboard)/components/ui/dialogSpacing.testing'
import { openDrawer } from '@/ui/Drawer/drawerSpacing.testing'
import { expectFirstRowUnderTitle } from '@/ui/Dropdown/menuSpacing.testing'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { MAIN_CONTENT_ID } from '@/ui/SkipLink/mainContent'

import type { TaskMapTask } from '../../../components/ui/TaskMap'
import { TaskStackList } from './TaskStackList'

const tasks: TaskMapTask[] = [
  {
    id: 't1',
    title: 'Assemble a wardrobe and two bedside tables',
    priceLabel: '£85',
    location: 'Bushey',
  },
  {
    id: 't2',
    title: 'Mount a 55" TV on a plasterboard wall',
    priceLabel: '£60',
    location: 'Bushey',
  },
  {
    id: 't3',
    title: 'Clear guttering on a semi-detached house',
    priceLabel: '£120',
    location: 'Bushey',
  },
]

const meta = {
  title: 'Search/TaskStackList',
  component: TaskStackList,
  parameters: { layout: 'fullscreen' },
  args: {
    stack: { taskIds: ['t1', 't2', 't3'], x: 420, y: 420 },
    tasks,
    isDesktop: true,
    onSelect: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof TaskStackList>

export default meta
type Story = StoryObj<typeof meta>

/** Desktop, cluster low on the map: the card opens above it. */
export const Desktop: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: /Mount a 55" TV/ }),
    )
    await expect(args.onSelect).toHaveBeenCalledWith('t2')
    await expect(args.onClose).toHaveBeenCalled()
  },
}

/**
 * Desktop, inside the search screen's wrapper, which takes no pointer events
 * so the map under it stays live (FE-411): the card takes them back, so a
 * mouse click on a row opens its task.
 */
export const DesktopInsideSearchWrapper: Story = {
  decorators: [
    (Story) => (
      <div style={{ pointerEvents: 'none' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const row = await canvas.findByRole('button', { name: /Mount a 55" TV/ })
    await expect(getComputedStyle(row).pointerEvents).toBe('auto')
    await userEvent.click(row)
    await expect(args.onSelect).toHaveBeenCalledWith('t2')
  },
}

/** Desktop, cluster near the top of the map: the card opens below it. */
export const DesktopBelowCluster: Story = {
  args: { stack: { taskIds: ['t1', 't2', 't3'], x: 420, y: 140 } },
}

/** Desktop, cluster at the left edge: the card stays inside the window. */
export const DesktopNearEdge: Story = {
  args: { stack: { taskIds: ['t1', 't2', 't3'], x: 24, y: 420 } },
  play: async ({ args, canvasElement }) => {
    const card = await within(canvasElement).findByRole('dialog')
    const [entrance] = card.getAnimations()
    if (!entrance) throw new Error('No entrance')
    entrance.pause()
    entrance.currentTime = 0
    await expect(getComputedStyle(card).opacity).toBe('0')
    // The card is pushed in from the edge, and still grows out of its cluster:
    // the point of the card over the pin does not move as it grows.
    const small = card.getBoundingClientRect()
    entrance.finish()
    const full = card.getBoundingClientRect()
    const pinX = args.stack?.x ?? 0
    await expect(
      Math.abs(
        (pinX - small.left) / small.width - (pinX - full.left) / full.width,
      ),
    ).toBeLessThan(0.005)
    await expect(small.width).toBeLessThan(full.width)
  },
}

/** More tasks than the card has room for. */
const manyTasks: TaskMapTask[] = Array.from({ length: 8 }, (_, i) => ({
  id: `many-${i}`,
  title: `Task ${i + 1} at the same address`,
  priceLabel: `£${40 + i * 15}`,
  location: 'Bushey',
}))

/** The page under the app's header (66 tall). The card opens once it is there, as in the app. */
function PageUnderHeader({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<HTMLElement | null>(null)
  return (
    <Box pt="66px">
      <main id={MAIN_CONTENT_ID} ref={setPage}>
        {page ? children : null}
      </main>
    </Box>
  )
}

/**
 * A low laptop window with the cluster just under its middle: the card takes
 * the room between the header and the cluster, and scrolls to its last row.
 */
export const DesktopLowWindow: Story = {
  ...viewportAt(1024, 600),
  args: {
    tasks: manyTasks,
    stack: { taskIds: manyTasks.map((task) => task.id), x: 700, y: 340 },
  },
  decorators: [
    (Story) => (
      <PageUnderHeader>
        <Story />
      </PageUnderHeader>
    ),
  ],
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('dialog')
    // Measured once it has grown to its size.
    await Promise.all(card.getAnimations().map((a) => a.finished))
    const { top, bottom } = card.getBoundingClientRect()
    expect(top).toBeGreaterThanOrEqual(66)
    expect(bottom).toBeLessThan(340)
    card.scrollTop = card.scrollHeight
    const last = within(card).getByRole('button', { name: /Task 8/ })
    expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom)
  },
}

/** Phone: the same list as a bottom sheet, with the task titles starting on the sheet title's left edge. */
export const Mobile: Story = {
  args: { isDesktop: false },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const sheet = within(canvasElement.ownerDocument.body)
    const dialog = await sheet.findByRole('dialog')
    const row = await sheet.findByRole('button', {
      name: /Assemble a wardrobe/,
    })
    const title = within(dialog).getByRole('heading')
    const taskTitle = within(row).getByText(/Assemble a wardrobe/)
    expect(
      Math.abs(
        taskTitle.getBoundingClientRect().left -
          title.getBoundingClientRect().left,
      ),
    ).toBeLessThanOrEqual(0.5)
  },
}

/**
 * The sheet's rows stay rows (FE-481 menus): the first is 24 under the title, as in
 * every sheet, and the rows keep their own 4 apart.
 */
export const MobileSpacing: Story = {
  ...phone390,
  args: { isDesktop: false },
  play: async ({ canvasElement }) => {
    const { dialog, title } = await openDrawer(canvasElement, '3 tasks here')
    const rows = within(dialog).getAllByRole('button', { name: /£/ })
    await expect(rows).toHaveLength(3)
    await expectFirstRowUnderTitle(title, rows[0] as Element)
    await expect(gapBelow(rows[0] as Element, rows[1] as Element)).toBe(4)
    await expect(gapBelow(rows[1] as Element, rows[2] as Element)).toBe(4)
  },
}

/** No cluster is open: nothing renders. */
export const Closed: Story = {
  args: { stack: null },
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).queryByRole('dialog')).toBeNull()
  },
}

/** Filters removed every task in the cluster: the card closes itself. */
export const FilteredOut: Story = {
  args: { stack: { taskIds: ['gone-1', 'gone-2'], x: 420, y: 420 } },
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).queryByRole('dialog')).toBeNull()
  },
}
