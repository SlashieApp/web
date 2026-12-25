import { Box, Stack } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { useUserStore } from '@/app/(auth)/store/user'
import { storyQuoteRow } from '@/app/(dashboard)/quotes/components/workerQuoteStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'

import { withIdleApollo } from '../../helpers/taskBrowseStoryDecorator'

import {
  TaskCard,
  type TaskCardProps,
  type TaskCardTask,
  type TaskCardWorkerQuoteProps,
} from './TaskCard'

/** Browse stories use the `task` object shape, not the legacy flat-prop union. */
type TaskCardBrowseTaskProps = Extract<
  Exclude<TaskCardProps, TaskCardWorkerQuoteProps>,
  { task: TaskCardTask }
>

const defaultTask: TaskCardTask = {
  id: 'task-1',
  title: 'Mount a 55-inch TV',
  description: 'Need a worker to mount one TV safely on a plasterboard wall.',
  location: 'Southwark',
  priceLabel: '£120',
  priceUnitLabel: 'Fixed price',
  categories: ['Tech setup'],
  distanceLabel: '1.2 miles',
  timingLabel: 'Flexible',
  thumbnailSrc:
    'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=300&h=300&fit=crop',
}

/** The home list's card (`toBrowseTaskCard`): the same task, drawn the home way. */
const homeTask: TaskCardTask = { ...defaultTask, layout: 'home' }

const meta = {
  title: 'Tasks/TaskCard',
  component: TaskCard,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  // The card's report control holds a mutation: keep it off the real API.
  decorators: [withIdleApollo],
  args: {
    task: defaultTask,
    detailsHref: '/tasks/task-1',
  },
  render: (args: TaskCardBrowseTaskProps) => (
    <Box maxW="520px" w="full">
      <TaskCard {...args} />
    </Box>
  ),
} satisfies Meta<TaskCardBrowseTaskProps>

export default meta

type Story = StoryObj<typeof meta>

const rect = (el: Element) => el.getBoundingClientRect()

/**
 * The photo: a 96 square inside the 1px border, its left corners the card's
 * 12 less the border, and the text 12 after it (14 from md).
 */
async function expectEdgeToEdgePhoto(canvasElement: HTMLElement) {
  const photo = canvasElement.querySelector(
    '[data-task-card-photo]',
  ) as HTMLElement
  const card = (photo.parentElement as HTMLElement).parentElement as HTMLElement
  await expect(rect(photo).width).toBe(96)
  await expect(rect(photo).height).toBe(96)
  await expect(rect(photo).top - rect(card).top).toBe(1)
  await expect(rect(photo).left - rect(card).left).toBe(1)
  const style = getComputedStyle(photo)
  await expect(style.borderTopLeftRadius).toBe('11px')
  await expect(style.borderBottomLeftRadius).toBe('11px')
  await expect(style.borderTopRightRadius).toBe('0px')
  const title = within(card).getByText(defaultTask.title)
  const gap = window.matchMedia('(min-width: 48rem)').matches ? 14 : 12
  await expect(rect(title).left - rect(photo).right).toBe(gap)
}

/** Badge, budget, distance and timing. No "jobs done" line (removed in FE-369). */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(defaultTask.title)).toBeVisible()
    await expect(canvas.queryByText(/jobs done/i)).toBeNull()
    await expectEdgeToEdgePhoto(canvasElement)
  },
}

/** Results loading: the card-shaped skeleton, its photo block edge to edge. */
export const Loading: Story = {
  render: () => (
    <Box maxW="520px" w="full">
      <TaskCard loading />
    </Box>
  ),
}

/**
 * The home card: the time is an eyebrow above the title, not a pill, and the
 * card shows no budget and no distance (the map pills above already show both).
 * Categories are a thinner row under the title.
 */
export const HomeCard: Story = {
  args: { task: homeTask },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const title = canvas.getByText(homeTask.title)
    await expect(title).toBeVisible()
    const time = canvasElement.querySelector(
      '[data-task-card-time]',
    ) as HTMLElement
    await expect(time).toHaveTextContent('Flexible')
    await expect(rect(time).bottom).toBeLessThanOrEqual(rect(title).top)
    const category = canvas.getByText('Tech setup')
    await expect(rect(category).top).toBeGreaterThanOrEqual(rect(title).bottom)
    // No budget, no unit and no distance anywhere on the card.
    await expect(canvas.queryByText('£120')).toBeNull()
    await expect(canvas.queryByText('Fixed price')).toBeNull()
    await expect(canvas.queryByText('1.2 miles')).toBeNull()
    await expect(
      getComputedStyle(
        canvasElement.querySelector('[data-task-card-meta]') as HTMLElement,
      ).display,
    ).toBe('none')
  },
}

/**
 * On the laptop list (FE-703) the price comes back, first in the tag row, and
 * the card is no taller for it. Still no distance.
 */
export const HomeCardWithPrice: Story = {
  render: () => (
    <Stack maxW="460px" w="full" gap={3}>
      {HOME_CASES.map(({ name, task }) => (
        <Box key={name} data-case={name}>
          <TaskCard task={task} detailsHref="/tasks/task-1" showPrice />
        </Box>
      ))}
      <Box data-case="without">
        <TaskCard task={homeTask} detailsHref="/tasks/task-1" />
      </Box>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const host = (name: string) =>
      canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement
    const height = (name: string) =>
      rect(host(name).firstElementChild as HTMLElement).height
    const plain = within(host('plain'))
    const price = host('plain').querySelector('[data-task-card-price]')
    await expect(price).toHaveTextContent('£120Fixed price')
    await expect(
      rect(plain.getByText('Tech setup')).left,
    ).toBeGreaterThanOrEqual(rect(price as Element).right)
    await expect(plain.queryByText('1.2 miles')).toBeNull()
    await expect(
      host('without').querySelector('[data-task-card-price]'),
    ).toBeNull()
    for (const { name } of HOME_CASES) {
      await expect(Math.abs(height(name) - height('without'))).toBeLessThan(0.5)
      // Every price starts at the same place, so they read down the list.
      await expect(
        rect(host(name).querySelector('[data-task-card-price]') as Element)
          .left,
      ).toBe(rect(price as Element).left)
    }
  },
}

/**
 * A task marked urgent (FE-603): the time eyebrow is purple, above the title.
 * There is no separate Urgent pill.
 */
export const HomeCardUrgent: Story = {
  args: { task: { ...homeTask, urgent: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const time = canvasElement.querySelector(
      '[data-task-card-time]',
    ) as HTMLElement
    await expect(time).toHaveAttribute('data-urgent')
    await expect(time).toHaveTextContent('Flexible')
    await expect(getComputedStyle(time).color).toBe('rgb(89, 37, 220)')
    await expect(rect(time).bottom).toBeLessThanOrEqual(
      rect(canvas.getByText(homeTask.title)).top,
    )
    await expect(canvas.queryByText('Urgent')).toBeNull()
  },
}

/** Not urgent: no such tag. */
export const HomeCardNotUrgent: Story = {
  args: { task: homeTask },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-task-card-urgent]'),
    ).toBeNull()
    await expect(within(canvasElement).queryByText('Urgent')).toBeNull()
  },
}

const HOME_CASES: { name: string; task: TaskCardTask }[] = [
  { name: 'plain', task: homeTask },
  { name: 'urgent', task: { ...homeTask, urgent: true } },
  {
    name: 'urgent-many-categories',
    task: {
      ...homeTask,
      urgent: true,
      timingLabel: 'Before Sat 28 Nov',
      categories: ['Plumbing', 'Bathroom fitting', 'Tiling', 'Leaky tap'],
    },
  },
  {
    name: 'long-title',
    task: {
      ...homeTask,
      title:
        'Need someone to mount a 55-inch TV, hide the cables in the wall, and tidy the living-room plaster this weekend',
    },
  },
  {
    name: 'long-unit',
    task: {
      ...homeTask,
      priceLabel: '£1,250',
      priceUnitLabel: 'per square metre of flooring',
      distanceLabel: '12.4 miles',
      timingLabel: 'Before Sat 28 Nov',
    },
  },
  { name: 'no-categories', task: { ...homeTask, categories: [] } },
  {
    name: 'many-categories',
    task: {
      ...homeTask,
      viewerRole: 'quoted',
      categories: ['Plumbing', 'Bathroom fitting', 'Tiling', 'Leaky tap'],
    },
  },
  { name: 'no-time', task: { ...homeTask, timingLabel: undefined } },
  { name: 'no-photo', task: { ...homeTask, thumbnailSrc: undefined } },
]

/**
 * Every home card is the same height, whatever the task holds: a long title,
 * a long budget unit, many categories, none, no time, no photo. The loading
 * card is that height too.
 */
export const HomeCardsSameHeight: Story = {
  render: () => (
    <Stack maxW="520px" w="full" gap={3}>
      {HOME_CASES.map(({ name, task }) => (
        <Box key={name} data-case={name}>
          <TaskCard task={task} detailsHref="/tasks/task-1" />
        </Box>
      ))}
      <Box data-case="loading">
        <TaskCard loading />
      </Box>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const heights = [...HOME_CASES.map((c) => c.name), 'loading'].map(
      (name) =>
        rect(
          (canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement)
            .firstElementChild as HTMLElement,
        ).height,
    )
    const [first, ...rest] = heights as [number, ...number[]]
    for (const height of rest) {
      await expect(Math.abs(height - first)).toBeLessThan(0.5)
    }
  },
}

/** The same on a phone, where the row is narrow. */
export const HomeCardsSameHeightPhone: Story = {
  ...HomeCardsSameHeight,
  globals: { viewport: { value: 'mobile1' } },
}

const LONG_TITLE =
  'Need someone to mount a 55-inch TV, hide the cables in the wall, and tidy the living-room plaster this weekend'
const LONG_TITLE_ZH =
  '需要師傅幫忙將五十五吋電視掛上牆、收好所有電線，並在本週末修補客廳牆身的灰泥'

const NARROW_CASES: { name: string; task: TaskCardTask }[] = [
  { name: 'en', task: { ...homeTask, title: LONG_TITLE } },
  { name: 'zh', task: { ...homeTask, title: LONG_TITLE_ZH } },
  {
    name: 'posted',
    task: { ...homeTask, title: LONG_TITLE, viewerRole: 'hosted' },
  },
  { name: 'short', task: { ...homeTask, title: 'Fix a tap' } },
  { name: 'meta-row', task: { ...defaultTask, title: LONG_TITLE } },
]

/** Lines of text the element draws. */
const lineCount = (el: Element) =>
  Math.round(
    rect(el).height / Number.parseFloat(getComputedStyle(el).lineHeight),
  )

/**
 * A card as narrow as a 320 phone's: the title takes two lines, and the date,
 * the ⋮ and the price stay on the card. A home card is no taller for it.
 */
export const NarrowTitles: Story = {
  render: () => (
    <Stack w="288px" gap={3}>
      {NARROW_CASES.map(({ name, task }) => (
        <Box key={name} data-case={name}>
          <TaskCard task={task} detailsHref="/tasks/task-1" />
        </Box>
      ))}
      <Box data-case="loading">
        <TaskCard loading />
      </Box>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const card = (name: string) =>
      canvasElement.querySelector(`[data-case="${name}"]`)
        ?.firstElementChild as HTMLElement
    for (const { name, task } of NARROW_CASES) {
      const host = within(card(name))
      const title = host.getByText(task.title)
      await expect(lineCount(title)).toBe(name === 'short' ? 1 : 2)
      const box = rect(card(name))
      const menu = rect(host.getByRole('button', { name: 'More actions' }))
      await expect(rect(title).right).toBeLessThanOrEqual(menu.left + 8)
      await expect(menu.right).toBeLessThanOrEqual(box.right)
      const time = card(name).querySelector('[data-task-card-time]') as Element
      await expect(rect(time).top).toBeGreaterThan(box.top)
      for (const el of card(name).querySelectorAll(
        '[data-task-card-tags], [data-task-card-meta]',
      )) {
        await expect(rect(el).bottom).toBeLessThan(box.bottom)
      }
    }
    await expect(within(card('meta-row')).getByText('£120')).toBeVisible()
    const home = ['en', 'zh', 'posted', 'short', 'loading']
    for (const name of home) {
      await expect(rect(card(name)).height).toBeCloseTo(98, 0)
    }
  },
}

/** A wide card, as the laptop search list draws it, keeps the title to one line. */
export const WideTitleOneLine: Story = {
  render: () => (
    <Box w="460px">
      <TaskCard
        task={{ ...homeTask, title: LONG_TITLE }}
        detailsHref="/tasks/task-1"
        showPrice
      />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const title = within(canvasElement).getByText(LONG_TITLE)
    await expect(lineCount(title)).toBe(1)
  },
}

/** What a touch screen (`hover: none`) says about the ⋮ as the card stands now. */
function touchStyle(element: Element) {
  const style: Partial<Record<'opacity' | 'pointerEvents', string>> = {}
  const read = (rules: CSSRuleList, touch: boolean) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        if (touch && element.matches(rule.selectorText)) {
          style.opacity = rule.style.opacity || style.opacity
          style.pointerEvents = rule.style.pointerEvents || style.pointerEvents
        }
        read(rule.cssRules, touch)
      } else if (rule instanceof CSSGroupingRule) {
        const media = rule instanceof CSSMediaRule ? rule.media.mediaText : ''
        read(rule.cssRules, touch || media.includes('hover: none'))
      }
    }
  }
  // The theme's rules are in <style> tags; a linked sheet may be closed to us.
  for (const sheet of document.styleSheets) {
    if (!sheet.href) read(sheet.cssRules, false)
  }
  return style
}

/**
 * On touch the ⋮ takes no tap until the card shows it: when picked, or with
 * keyboard focus. A press alone (focus without the ring) does not bring it in.
 * A card that can't be picked shows it from the start.
 */
export const TouchOptionsWaitToShow: Story = {
  render: () => (
    <Stack maxW="360px" gap={3}>
      <Box data-case="rest">
        <TaskCard task={homeTask} onActivate={fn()} />
      </Box>
      <Box data-case="picked">
        <TaskCard task={homeTask} onActivate={fn()} isActive />
      </Box>
      <Box data-case="never picked">
        <TaskCard
          task={defaultTask}
          detailsHref="/tasks/task-1"
          showDetailsCta
        />
      </Box>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const host = (name: string) =>
      canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement
    const options = (name: string) =>
      host(name).querySelector('[data-task-card-options]') as Element
    await expect(touchStyle(options('rest'))).toEqual({
      opacity: '0',
      pointerEvents: 'none',
    })
    for (const name of ['picked', 'never picked']) {
      await expect(touchStyle(options(name))).toEqual({
        opacity: '1',
        pointerEvents: 'auto',
      })
    }
    const press = within(host('rest')).getByRole('button', {
      name: /Select to highlight on map/,
    })
    press.focus({ focusVisible: false } as FocusOptions)
    await expect(touchStyle(options('rest'))).toEqual({
      opacity: '0',
      pointerEvents: 'none',
    })
    press.blur()
    press.focus({ focusVisible: true } as FocusOptions)
    await expect(touchStyle(options('rest'))).toEqual({
      opacity: '1',
      pointerEvents: 'auto',
    })
  },
}

/** The loading card is as tall as a home card, and its photo block as tall as the card's photo. */
export const LoadingMatchesCard: Story = {
  render: () => (
    <Stack maxW="520px" w="full" gap={4}>
      <Box data-case="loading">
        <TaskCard loading />
      </Box>
      <Box data-case="card">
        <TaskCard task={homeTask} detailsHref="/tasks/task-1" />
      </Box>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const host = (name: string) =>
      canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement
    const loading = host('loading').firstElementChild as HTMLElement
    const card = host('card').firstElementChild as HTMLElement
    await expect(
      Math.abs(rect(loading).height - rect(card).height),
    ).toBeLessThan(0.5)
    const block = (loading.firstElementChild as HTMLElement)
      .firstElementChild as HTMLElement
    const photo = card.querySelector('[data-task-card-photo]') as HTMLElement
    await expect(rect(block).width).toBe(96)
    await expect(
      Math.abs(rect(block).height - rect(photo).height),
    ).toBeLessThan(0.5)
  },
}

/** Long title: one line on a wide card, two on a narrow one. */
export const LongTitle: Story = {
  args: {
    task: {
      ...defaultTask,
      title:
        'Need someone to mount a 55-inch TV, hide the cables in the wall, and tidy the living-room plaster this weekend',
    },
  },
}

/** No price (My Tasks' own rows): the pound amount is left out of the meta line. */
export const MissingBudget: Story = {
  args: { task: { ...defaultTask, priceLabel: '', priceUnitLabel: undefined } },
}

/** An open budget (FE-584): "Open budget" in the price slot, with no unit. */
export const OpenBudget: Story = {
  args: {
    task: {
      ...defaultTask,
      priceLabel: 'Open budget',
      priceUnitLabel: undefined,
    },
  },
}

/** The poster's own unit, as typed, beside the amount. */
export const OwnUnit: Story = {
  args: {
    task: { ...defaultTask, priceLabel: '£15', priceUnitLabel: 'per room' },
  },
}

/** No photo: the same edge-to-edge box, grey with the image icon. */
export const NoThumbnail: Story = {
  args: { task: { ...defaultTask, thumbnailSrc: undefined } },
  play: async ({ canvasElement }) => {
    await expectEdgeToEdgePhoto(canvasElement)
    const photo = canvasElement.querySelector(
      '[data-task-card-photo]',
    ) as HTMLElement
    await expect(photo.querySelector('img')).toBeNull()
    await expect(photo.querySelector('svg')).not.toBeNull()
  },
}

/** No category: the pill row is left out and the title leads. */
export const NoCategories: Story = {
  args: { task: { ...defaultTask, categories: undefined } },
}

/** Several categories: one pill each on one row, fading out before the ⋮ button. */
export const ManyCategories: Story = {
  args: {
    task: {
      ...defaultTask,
      categories: [
        'Tech setup',
        'Handyman',
        'Mounting',
        'Electrical',
        'Plumbing',
        'Painting',
        'Furniture',
        'Assembly',
        'Garden and outdoor',
        'Cleaning and tidying',
      ],
    },
  },
  play: async ({ canvasElement }) => {
    // The API allows 10 categories: enough to run past any card's edge, so
    // this doesn't hang on a font's widths (FE-461: 8 fitted to the pixel).
    const pill = within(canvasElement).getByText('Cleaning and tidying')
    await expect(pill).toBeInTheDocument()
    const row = pill.parentElement as HTMLElement
    // One line: every pill shares the first one's top.
    const tops = new Set(
      [...row.children].map((child) =>
        Math.round(child.getBoundingClientRect().top),
      ),
    )
    await expect(tops.size).toBe(1)
    // Past the visible edge.
    await expect(row.scrollWidth).toBeGreaterThan(row.clientWidth)
  },
}

/** You quoted on it (search and My Tasks): the role pill leads the categories. */
export const YouQuoted: Story = {
  args: { task: { ...defaultTask, viewerRole: 'quoted' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Quoted')).toBeVisible()
  },
}

/** You posted it: a small flag on the right, not a pill in the tag row. */
export const YouHosted: Story = {
  args: { task: { ...defaultTask, viewerRole: 'hosted' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const flag = canvasElement.querySelector(
      '[data-task-card-posted]',
    ) as HTMLElement
    const title = canvas.getByText(defaultTask.title)
    await expect(flag).toHaveTextContent('Posted')
    await expect(rect(flag).left).toBeGreaterThan(rect(title).left)
    await expect(rect(flag).top).toBeLessThan(rect(title).top)
  },
}

/** My tasks: a quote that is over adds Closed after the role pill. */
export const WithTags: Story = {
  args: {
    tags: ['Closed'],
    task: {
      ...defaultTask,
      viewerRole: 'quoted',
      categories: ['Tech setup', 'Handyman'],
    },
  },
}

/** A booked job: the time leads the meta line as a figure (600, tabular, ink). */
export const BookedTimeLeads: Story = {
  args: {
    task: { ...defaultTask, timingLabel: 'Today 14:00', timingTone: 'lead' },
  },
}

/** A booked job past its date: the time leads, in red. */
export const OverdueTime: Story = {
  args: {
    task: { ...defaultTask, timingLabel: 'Overdue', timingTone: 'overdue' },
  },
}

/** My tasks and worker lists: the quote count line under the meta row. */
export const WithQuotesLabel: Story = {
  args: { task: { ...defaultTask, quotesLabel: '5 quotes' } },
}

/** My tasks' Needs you: the ask in ink, in place of the quote line, and one button. */
export const WithAskAndAction: Story = {
  args: {
    task: {
      ...defaultTask,
      quotesLabel: '5 quotes',
      askLabel: '3 quotes to compare',
    },
    onActivate: fn(),
    action: (
      <button type="button" style={{ minHeight: 44 }}>
        Compare
      </button>
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('3 quotes to compare')).toBeVisible()
    await expect(canvas.queryByText('5 quotes')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Compare' }))
    await expect(args.onActivate).not.toHaveBeenCalled()
  },
}

/** Highlighted because its pin is selected on the map. */
export const Active: Story = {
  args: { isActive: true },
}

/** Bookmark button, not saved yet. */
export const Bookmarkable: Story = {
  args: { isSaved: false, onToggleSave: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', {
        name: /Bookmark Mount a 55-inch TV/,
      }),
    )
    await expect(args.onToggleSave).toHaveBeenCalledOnce()
  },
}

/** Bookmarked: the button is filled and offers to remove it. */
export const ListItemSaved: Story = {
  args: { isSaved: true, onToggleSave: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: /Remove bookmark from/ })
  },
}

/** Selected row on desktop: taller card with the details arrow. */
export const ListItemExpanded: Story = {
  args: {
    isActive: true,
    isExpanded: true,
    showDetailsCta: true,
    detailsCtaLabel: 'View task',
  },
}

/** A list row: the whole card is a button that selects the task on the map. */
export const ActivatableRow: Story = {
  args: { onActivate: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: /Select to highlight on map/ }),
    )
    await expect(args.onActivate).toHaveBeenCalledOnce()
  },
}

/** Mobile carousel card: a plain surface that lets horizontal swipes through. */
export const CarouselCard: Story = {
  args: {
    activateMode: 'gesture',
    activateCursor: 'grab',
    activateAriaLabel: 'Mount a 55-inch TV. View task details.',
    onActivate: fn(),
  },
}

/** `variant="workerQuote"` hands over to the worker quote card. */
export const WorkerQuoteVariant: Story = {
  render: () => (
    <Box maxW="520px" w="full">
      <TaskCard variant="workerQuote" {...storyQuoteRow()} />
    </Box>
  ),
}

/**
 * On a Chinese page the starter categories read in Chinese (FE-755), on the card
 * and in what Report says about the task. Others stay as typed.
 */
export const StarterCategoriesInChinese: Story = {
  args: {
    task: {
      ...defaultTask,
      categories: ['Cleaning', 'Moving', 'Dog walking'],
    },
  },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/search' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  // Report opens its form for someone signed in; a guest is sent to log in.
  beforeEach: () => {
    useUserStore.setState({ user: { id: 'viewer' } as never })
    return () => useUserStore.setState({ user: null })
  },
  play: async ({ canvasElement }) => {
    const tags = canvasElement.querySelector('[data-task-card-tags]')
    await expect(tags).toHaveTextContent('清潔搬運Dog walking')

    const more = canvasElement.querySelector(
      '[data-task-card-options] button',
    ) as HTMLElement
    await userEvent.click(more)
    const menu = document.getElementById(
      more.getAttribute('aria-controls') as string,
    ) as HTMLElement
    await userEvent.click(within(menu).getByRole('button'))
    const dialog = await within(document.body).findByRole('dialog')
    await expect(dialog).toHaveTextContent('Southwark · 清潔')
  },
}
