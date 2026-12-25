import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { clearPlaces, markBack } from '@/utils/usePlaceMemory'

import {
  forgetListHrefs,
  rememberSearchPick,
} from '../../helpers/openTaskDetailFromBrowse'
import { withTaskBrowseQuery } from '../../helpers/taskBrowseStoryDecorator'
import { storyBrowseTasks } from '../../helpers/taskBrowseStoryFixtures'
import { SearchScreen } from './SearchScreen'

/**
 * The whole /search screen: search panel (desktop) or search bar and carousel
 * (phone) over the map. The map itself lives in the layout's persistent host,
 * so a story shows a plain surface behind it.
 */
const meta = {
  title: 'Search/SearchScreen',
  component: SearchScreen,
  parameters: {
    layout: 'fullscreen',
    nextjs: { navigation: { pathname: '/search' } },
  },
  decorators: [
    (Story) => (
      <Box
        position="relative"
        h="100dvh"
        w="full"
        display="flex"
        flexDirection="column"
        bg="bg.subtle"
      >
        <Story />
      </Box>
    ),
  ],
} satisfies Meta<typeof SearchScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Both layouts stay mounted (CSS hides one), so wait for a visible match. */
async function expectShown(find: () => HTMLElement[]) {
  await waitFor(() =>
    expect(find().filter((el) => el.checkVisibility()).length).toBeGreaterThan(
      0,
    ),
  )
}

/** The phone's row stands at this task: its card is picked and in the middle. */
async function expectRowAt(canvasElement: HTMLElement, title: string) {
  await waitFor(
    () => {
      const card = within(canvasElement)
        .queryAllByLabelText(`${title}. View task details.`)
        .find((el) => el.checkVisibility())
      expect(card).toHaveAttribute('aria-current', 'true')
      const box = card?.getBoundingClientRect() ?? new DOMRect()
      expect(
        Math.abs(box.left + box.width / 2 - window.innerWidth / 2),
      ).toBeLessThan(2)
    },
    // The row slides to its card, slower on a busy machine.
    { timeout: 3000 },
  )
}

/** Phone: the field on the map opens the sheet, and its own takes the words. */
async function searchOnPhone(canvasElement: HTMLElement, words: string) {
  await userEvent.click(
    within(canvasElement).getByRole('textbox', { name: 'Search a task' }),
  )
  const field = await within(canvasElement.ownerDocument.body).findByRole(
    'searchbox',
    { name: 'Search a task' },
  )
  await userEvent.type(field, words)
}

/** The address the screen opens on. */
const openedAt = (query: Record<string, string>) => ({
  nextjs: { navigation: { pathname: '/search', query } },
})

const desktop = { globals: { viewport: { value: 'desktop' } } } as const
const phone = { globals: { viewport: { value: 'mobile1' } } } as const

/** Desktop: the search panel lists tasks nearest first, none selected until picked. */
export const Desktop: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '5 tasks near London' })
    await expectShown(() => canvas.queryAllByText(storyBrowseTasks[0].title))
    // The phone carousel stays mounted (hidden) on desktop and used to select
    // its first card while setting up, a moment after the results showed.
    await new Promise((resolve) => setTimeout(resolve, 500))
    await expect(
      canvas.getByRole('button', {
        name: `${storyBrowseTasks[0].title}. Select to highlight on map.`,
      }),
    ).not.toHaveAttribute('aria-current')
  },
}

/** Desktop, back from a task: its card is still the open one (FE-746). */
export const DesktopBackToTheSameCard: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery()],
  beforeEach: backFromTheThirdTask,
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('button', {
      name: `${storyBrowseTasks[2].title}. View task details.`,
    })
    await expect(card).toHaveAttribute('aria-current', 'true')
  },
}

/** Desktop while the first page loads: skeleton title and cards. */
export const DesktopLoading: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery({ query: 'loading' })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('searchbox', {
      name: 'Search a task',
    })
  },
}

/** Desktop, nothing matches the search: the empty state with Clear filters. */
export const DesktopNoResults: Story = {
  ...desktop,
  parameters: openedAt({ q: 'chandelier' }),
  decorators: [withTaskBrowseQuery({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() => canvas.queryAllByText('No tasks match your search'))
    await canvas.findByRole('button', { name: 'Clear filters' })
  },
}

/** Desktop, no open tasks anywhere: the invitation to be first, and no count over it (FE-697). */
export const DesktopNoTasksYet: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() =>
      canvas.queryAllByText('No tasks here yet. Be the first.'),
    )
    expect(canvas.queryByText(/0 tasks/)).toBeNull()
  },
}

/** Desktop after the request failed: a warning row with Try again, and no "0 tasks" over it. */
export const DesktopLoadFailed: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery({ query: 'error' })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Try again' })
    expect(canvas.queryByText(/0 tasks/)).toBeNull()
  },
}

/**
 * Laptop: a second search that fails leaves none of the first one's tasks
 * (FE-746). They don't come back while it is tried again either.
 */
export const DesktopSearchFailed: Story = {
  ...desktop,
  decorators: [withTaskBrowseQuery({ query: 'refreshFailed' })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() => canvas.queryAllByText(storyBrowseTasks[0].title))
    await userEvent.type(canvas.getByRole('searchbox'), 'tap')
    const again = await canvas.findByRole(
      'button',
      { name: 'Try again' },
      { timeout: 3000 },
    )
    await expect(canvas.queryByText(storyBrowseTasks[0].title)).toBeNull()
    await expect(canvas.queryByText(/\d+ tasks? /)).toBeNull()

    await userEvent.click(again)
    await waitFor(() =>
      expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull(),
    )
    await expect(canvas.queryByText(storyBrowseTasks[0].title)).toBeNull()
  },
}

/**
 * A shared link, and a search gone back to: the centre, radius, words, date and
 * budget come from the URL.
 */
export const DesktopSharedLink: Story = {
  ...desktop,
  parameters: openedAt({
    lat: '51.5362',
    lng: '-0.1033',
    radius: '5',
    q: 'tap',
    date: 'week',
    max: '100',
  }),
  decorators: [withTaskBrowseQuery()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '5 tasks near this area' })
    await expectShown(() => canvas.queryAllByDisplayValue('tap'))
    await expectShown(() =>
      canvas.queryAllByRole('button', { name: 'This week' }),
    )
    await expectShown(() =>
      canvas.queryAllByRole('button', { name: 'Up to £100' }),
    )
  },
}

/** Phone: logo, search bar and filter chips on top, task cards at the bottom. */
export const Mobile: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() => canvas.queryAllByText(storyBrowseTasks[0].title))
    await canvas.findByRole('textbox', { name: 'Search a task' })
    // The centred card starts selected, so its pin is highlighted.
    await expectShown(() =>
      canvas
        .queryAllByLabelText(`${storyBrowseTasks[0].title}. View task details.`)
        .filter((el) => el.getAttribute('aria-current') === 'true'),
    )
  },
}

/** Arriving by Back from the third task, whose card is remembered. */
function backFromTheThirdTask() {
  rememberSearchPick(storyBrowseTasks[2].id)
  markBack('/search')
  return () => {
    clearPlaces()
    forgetListHrefs()
  }
}

/** Phone, back from a task: the row is where it was, at that task's card (FE-746). */
export const MobileBackToTheSameCard: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery()],
  beforeEach: backFromTheThirdTask,
  play: async ({ canvasElement }) => {
    await expectRowAt(canvasElement, storyBrowseTasks[2].title)
  },
}

/** Phone: a new search starts the row at its first card (FE-746). */
export const MobileNewSearchStartsAtFirstCard: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery()],
  beforeEach: backFromTheThirdTask,
  play: async ({ canvasElement }) => {
    await expectRowAt(canvasElement, storyBrowseTasks[2].title)
    await searchOnPhone(canvasElement, 'tap')
    await expectRowAt(canvasElement, storyBrowseTasks[0].title)
  },
}

/** Phone while the first page loads: one skeleton card. */
export const MobileLoading: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery({ query: 'loading' })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('textbox', {
      name: 'Search a task',
    })
  },
}

/** Phone, no open tasks anywhere: the invitation to be first, over the map (FE-697). */
export const MobileNoTasksYet: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() =>
      canvas.queryAllByText('No tasks here yet. Be the first.'),
    )
  },
}

/** Phone after the request failed: the strip says so, with Try again. */
export const MobileLoadFailed: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery({ query: 'error' })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() =>
      canvas.queryAllByRole('button', { name: 'Try again' }),
    )
  },
}

/**
 * Phone: a second search that fails. The row says so, with Try again: the first
 * search's cards would look like its answer (FE-746).
 */
export const MobileSearchFailed: Story = {
  ...phone,
  decorators: [withTaskBrowseQuery({ query: 'refreshFailed' })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() => canvas.queryAllByText(storyBrowseTasks[0].title))
    await searchOnPhone(canvasElement, 'tap')
    const page = within(canvasElement.ownerDocument.body)
    const sheet = await page.findByRole('dialog')
    await within(sheet).findByRole(
      'button',
      { name: 'Try again' },
      { timeout: 3000 },
    )
    await userEvent.keyboard('{Escape}')
    await expectShown(() =>
      canvas.queryAllByRole('button', { name: 'Try again' }),
    )
    await expect(canvas.queryByText(storyBrowseTasks[0].title)).toBeNull()
  },
}

/** Phone, nothing matches the search: the empty-state card replaces the cards. */
export const MobileNoResults: Story = {
  ...phone,
  parameters: openedAt({ q: 'chandelier' }),
  decorators: [withTaskBrowseQuery({ tasks: [] })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectShown(() => canvas.queryAllByText('No tasks match your search'))
  },
}
