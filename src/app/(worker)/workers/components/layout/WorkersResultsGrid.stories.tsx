import { Box, Container } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { findScrollParent } from '@/utils/findScrollParent'
import { clearPlaces, markBack, savePlace } from '@/utils/usePlaceMemory'

import { useWorkerSearch } from '../../context/WorkerSearchProvider'
import { withWorkersStory } from '../workersStoryDecorator'
import { storyWorkers } from '../workersStoryFixtures'
import { WorkersResultsGrid } from './WorkersResultsGrid'

/**
 * Directory results: a "N workers near ..." title, then a grid of worker
 * cards, or a skeleton grid while loading. With nobody to list, a message says
 * why and what to do next.
 */
const meta = {
  title: 'Workers/WorkersResultsGrid',
  component: WorkersResultsGrid,
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Container py={6}>
      <WorkersResultsGrid />
    </Container>
  ),
} satisfies Meta<typeof WorkersResultsGrid>

export default meta
type Story = StoryObj<typeof meta>

/** Eight workers near London: verified and not, with and without photo and rating. */
export const Default: Story = {
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '8 workers near London' }),
    ).toBeVisible()
    await expect(await canvas.findByText('Maya Okafor')).toBeVisible()
    // Nobody has chosen an area, so no card says how far away anyone is.
    expect(canvas.queryByText(/away|Nearby/)).toBeNull()
    // BE-130: Maya is on Unlimited with a title; no one else has one.
    const titles = canvasElement.querySelectorAll('[data-worker-title]')
    await expect(titles).toHaveLength(1)
    await expect(titles[0]).toHaveTextContent('Handyman')
  },
}

/**
 * Someone chose an area: each card says how far away the worker is. Tom has no
 * place saved, so his card says nothing about it.
 */
export const FromAChosenArea: Story = {
  decorators: [
    withWorkersStory({
      area: { label: 'Camden', lat: 51.539, lng: -0.1426 },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '8 workers near Camden' })
    const card = (name: string) =>
      within(canvas.getByRole('link', { name }).closest('li') as HTMLElement)
    await expect(card('Maya Okafor').getByText('Nearby')).toBeVisible()
    await expect(card('Daniel Reyes').getByText('3.7 miles away')).toBeVisible()
    expect(card('Tom Hargreaves').queryByText(/away|Nearby/)).toBeNull()
  },
}

/** The same in Chinese. */
export const FromAChosenAreaZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/workers' } } },
  decorators: [
    withWorkersStory({
      area: { label: 'Camden', lat: 51.539, lng: -0.1426 },
    }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('就在附近')
    await canvas.findByText('距離 3.7 英里')
  },
}

/**
 * On a laptop the plain cards of a row are the same height, and the card with
 * a photo of their work (Sofia, fifth) takes two rows, so there are no holes
 * and the cards still read nearest first.
 */
export const TallCardTakesTwoRows: Story = {
  parameters: { ...viewportAt(1280).parameters, layout: 'fullscreen' },
  globals: viewportAt(1280).globals,
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Maya Okafor')
    const boxes = canvas
      .getAllByRole('listitem')
      .map((card) => card.getBoundingClientRect())
    const [first, second, third, fourth, tall, sixth, seventh, eighth] = boxes
    for (const row of [
      [first, second, third],
      [fourth, sixth],
      [seventh, eighth],
    ]) {
      for (const box of row) {
        await expect(box.top).toBe(row[0].top)
        await expect(box.bottom).toBe(row[0].bottom)
      }
    }
    // Second row: Tom, Sofia, Kwame. Third: Hannah, (Sofia), Omar.
    await expect(tall.top).toBe(fourth.top)
    await expect(tall.bottom).toBe(seventh.bottom)
    await expect(seventh.left).toBe(first.left)
    await expect(eighth.left).toBe(sixth.left)
    // Maya has a title and Daniel has none: their skills still share a line.
    const foot = (text: string) =>
      canvas.getByText(text).getBoundingClientRect().bottom
    await expect(foot('Plumbing')).toBe(foot('Assembly'))
    await expect(foot('Cleaning')).toBe(foot('Assembly'))
  },
}

/**
 * A few workers, one with a photo of their work: the tall card reaches below
 * the row, and the cards beside it stay as tall as what they say.
 */
export const FewWithATallCard: Story = {
  parameters: { ...viewportAt(1280).parameters, layout: 'fullscreen' },
  globals: viewportAt(1280).globals,
  decorators: [withWorkersStory({ workers: storyWorkers.slice(3, 6) })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Tom Hargreaves')
    const [left, tall, right] = canvas
      .getAllByRole('listitem')
      .map((card) => card.getBoundingClientRect())
    await expect(left.bottom).toBe(right.bottom)
    await expect(left.height).toBeLessThan(220)
    await expect(tall.top).toBe(left.top)
    await expect(tall.height).toBeGreaterThan(left.height + 180)
  },
}

/** One result: the title reads "1 worker near ...". */
export const SingleResult: Story = {
  decorators: [withWorkersStory({ workers: storyWorkers.slice(0, 1) })],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', {
        name: '1 worker near London',
      }),
    ).toBeVisible()
  },
}

/** Phone: one card to a row, each as tall as what it says. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: [withWorkersStory()],
}

/** Phone with filters applied: the active filters show as chips under the title. */
export const PhoneFiltersApplied: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: [
    withWorkersStory({
      workers: storyWorkers.filter((worker) => worker.isVerified).slice(0, 4),
      area: { label: 'Camden', lat: 51.539, lng: -0.1426 },
      searchText: 'plumbing',
      verifiedOnly: true,
      radiusMiles: 25,
    }),
  ],
}

/** Search still loading: a skeleton title and six skeleton cards. */
export const Loading: Story = {
  decorators: [withWorkersStory({ workers: null })],
}

/**
 * Nobody covers the area yet and nothing is filtered: the page says so once,
 * with no count and no Clear filters, and invites people to be first (FE-697).
 */
export const Empty: Story = {
  decorators: [withWorkersStory({ workers: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'No workers near London yet',
      }),
    ).toBeVisible()
    await expect(canvas.getAllByRole('heading')).toHaveLength(1)
    await expect(
      canvas.getByRole('link', { name: 'Post a task' }),
    ).toHaveAttribute('href', '/tasks/create')
    await expect(
      canvas.getByRole('link', { name: 'Become a worker' }),
    ).toHaveAttribute('href', '/worker/setup')
    expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  },
}

/** The same for someone who is a worker already: they are only offered Post a task. */
export const EmptyWorker: Story = {
  decorators: [withWorkersStory({ workers: [] })],
  beforeEach: () => {
    useUserStore.setState({
      me: { id: 'viewer-1', worker: { id: 'worker-1' } } as MeSnapshot,
    })
    return () => useUserStore.setState({ me: null })
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      'Post your task and workers can quote as they join.',
    )
    await canvas.findByRole('link', { name: 'Post a task' })
    expect(canvas.queryByRole('link', { name: 'Become a worker' })).toBeNull()
  },
}

/** The same page in Chinese. */
export const EmptyZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/workers' } } },
  decorators: [
    withWorkersStory({ workers: [] }),
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', {
      name: '倫敦附近還沒有工作者',
    })
  },
}

/** A wide distance and still nobody: that is an empty area, not a filter to clear. */
export const EmptyWideDistance: Story = {
  decorators: [withWorkersStory({ workers: [], radiusMiles: 50 })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'No workers near London yet' })
    expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  },
}

/**
 * No workers match the filters: the message names the searched area, and Clear
 * filters puts the words, Verified and the distance back.
 */
export const EmptyWithFilters: Story = {
  decorators: [
    withWorkersStory({
      workers: [],
      area: { label: 'Camden', lat: 51.539, lng: -0.1426 },
      searchText: 'welding',
      verifiedOnly: true,
      radiusMiles: 5,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'No workers match your filters',
    })
    await canvas.findByText(
      'Try a wider distance around Camden, or another skill.',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Clear filters' }))
    // Nothing narrows the search any more, so what is left is an empty area.
    await canvas.findByRole('heading', { name: 'No workers near Camden yet' })
    expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  },
}

/** The search request failed: the page says so with Try again, never "0 workers". */
export const QueryFailed: Story = {
  decorators: [withWorkersStory({ failed: true })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t load workers.',
    )
    await canvas.findByRole('button', { name: 'Try again' })
    expect(canvas.queryByRole('heading')).toBeNull()
  },
}

/** A phone held sideways: two columns, and the photo card takes two rows. */
export const TwoColumns: Story = {
  ...viewportAt(667, 375),
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Maya Okafor')
    const [first, second] = canvas
      .getAllByRole('listitem')
      .map((card) => card.getBoundingClientRect())
    await expect(second.top).toBe(first.top)
    await expect(second.left).toBeGreaterThan(first.right)
  },
}

/** Story-only: a change of filters, as the drawer's would make one. */
function ChangeSearch() {
  const { clearWorkerFilters } = useWorkerSearch()
  return (
    <Box as="button" onClick={clearWorkerFilters}>
      Change the search
    </Box>
  )
}

const withSearchChange = (later: 'loading' | 'failed'): Story['decorators'] => [
  (Story) => (
    <>
      <ChangeSearch />
      <Story />
    </>
  ),
  withWorkersStory({ searchText: 'plumbing', later }),
]

/** The count is said, once the results are in (the heading changes silently). */
export const CountIsAnnounced: Story = {
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[aria-live="polite"]'),
      ).toHaveTextContent('8 workers near London'),
    )
  },
}

/**
 * A new search: the cards stay under the running line while it loads, and
 * nothing is said until it has answered.
 */
export const KeepsCardsWhileSearching: Story = {
  decorators: withSearchChange('loading'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Maya Okafor')
    await userEvent.click(
      canvas.getByRole('button', { name: 'Change the search' }),
    )
    await canvas.findByRole('progressbar', { name: 'Updating results…' })
    await expect(canvas.getByText('Maya Okafor')).toBeVisible()
    await expect(canvas.getAllByRole('listitem')).toHaveLength(8)
    await expect(canvasElement.querySelector('[aria-busy="true"]')).toBeTruthy()
    await expect(
      canvasElement.querySelector('[aria-live="polite"]'),
    ).toHaveTextContent('')
  },
}

/** Arriving by Back from a profile: the list is where it was left (FE-746). */
export const BackToTheSamePlace: Story = {
  ...viewportAt(390),
  decorators: [
    (Story) => (
      <Box h="100dvh" overflowY="auto">
        <Story />
      </Box>
    ),
    withWorkersStory(),
  ],
  beforeEach: () => {
    savePlace(window.location.pathname + window.location.search, 600)
    markBack(window.location.href)
    return clearPlaces
  },
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByText('Maya Okafor')
    const pane = findScrollParent(card)
    await waitFor(() => expect(pane?.scrollTop).toBe(600))
  },
}

/**
 * A new search that fails shows the failure, not the cards from before. They
 * don't come back while it is tried again either.
 */
export const FailedSearchShowsError: Story = {
  decorators: withSearchChange('failed'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Maya Okafor')
    await userEvent.click(
      canvas.getByRole('button', { name: 'Change the search' }),
    )
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t load workers.',
    )
    expect(canvas.queryByText('Maya Okafor')).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(canvas.queryByRole('alert')).toBeNull())
    expect(canvas.queryByText('Maya Okafor')).toBeNull()
  },
}
