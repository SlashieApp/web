import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { getRouter } from '@storybook/nextjs-vite/navigation.mock'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { findScrollParent } from '@/utils/findScrollParent'
import { clearPlaces, markBack } from '@/utils/usePlaceMemory'

import {
  forgetListHrefs,
  rememberListOpen,
  rememberSearchPick,
  wasListOpen,
} from '../../helpers/openTaskDetailFromBrowse'
import { withTaskBrowseQuery } from '../../helpers/taskBrowseStoryDecorator'
import {
  storyBrowseTaskPage,
  storyBrowseTasks,
} from '../../helpers/taskBrowseStoryFixtures'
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

/** The screen, and the task's page, whose Back draws the screen afresh. */
function SearchAndTaskPage() {
  const [page, setPage] = useState<'search' | 'task'>('search')
  return (
    <>
      {page === 'search' ? <SearchScreen /> : null}
      <button type="button" onClick={() => setPage('task')}>
        To the task
      </button>
      <button
        type="button"
        onClick={() => {
          markBack(window.location.href)
          setPage('search')
        }}
      >
        Back
      </button>
    </>
  )
}

const thereAndBack = {
  ...phone,
  render: () => <SearchAndTaskPage />,
  decorators: [withTaskBrowseQuery({ tasks: storyBrowseTaskPage(12) })],
  beforeEach: () => () => {
    clearPlaces()
    forgetListHrefs()
  },
} satisfies Story

/** On to the task's page, as by the browser's Forward: nothing is pressed. */
async function toTheTask(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  canvas.getByRole('button', { name: 'To the task', hidden: true }).click()
  await waitFor(() => expect(canvas.queryByRole('textbox')).toBeNull())
}

function goBack(canvasElement: HTMLElement) {
  within(canvasElement)
    .getByRole('button', { name: 'Back', hidden: true })
    .click()
}

/** Presses the card of a task, then goes to its page and back. */
async function openTaskAndGoBack(canvasElement: HTMLElement, card: Element) {
  await userEvent.click(card)
  await expect(getRouter().push).toHaveBeenCalledOnce()
  await toTheTask(canvasElement)
  goBack(canvasElement)
}

const ninth = { name: /\(9\)\. View task details\.$/ }

/** Phone: opens the list by hand and finds its ninth card. */
async function ninthInTheList(canvasElement: HTMLElement) {
  await userEvent.click(
    within(canvasElement).getByRole('textbox', { name: 'Search a task' }),
  )
  return within(canvasElement.ownerDocument.body).findByRole('button', ninth)
}

/** The ninth card has the focus and stands in the list's view. */
async function expectNinthInView(canvasElement: HTMLElement) {
  const page = within(canvasElement.ownerDocument.body)
  const card = await page.findByRole('button', ninth)
  await waitFor(() => expect(card).toHaveFocus())
  const view = (findScrollParent(card) as HTMLElement).getBoundingClientRect()
  await waitFor(() => {
    const { top, bottom } = card.getBoundingClientRect()
    expect(top).toBeGreaterThanOrEqual(view.top)
    expect(bottom).toBeLessThanOrEqual(view.bottom)
  })
}

/**
 * Phone, back from a task opened in the list: the list lies over the map again,
 * from the first draw, where it was. The keyboard stays down: the focus is on
 * the card, not in the search. Opened by hand, it is a search as always (FE-746).
 */
export const MobileBackToTheList: Story = {
  ...thereAndBack,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const card = await ninthInTheList(canvasElement)
    const pane = findScrollParent(card) as HTMLElement
    pane.scrollTop = 777
    await openTaskAndGoBack(canvasElement, card)

    const sheet = page.getByRole('dialog', { name: 'Search tasks' })
    const opened = await within(sheet).findByRole('button', ninth)
    const samePane = findScrollParent(opened) as HTMLElement
    await waitFor(() => expect(samePane.scrollTop).toBe(777))
    await expect(samePane).not.toBe(pane)
    await expect(opened).toHaveAttribute('aria-current', 'true')
    await waitFor(() => expect(opened).toHaveFocus())
    // The row under the sheet slides to that card too: it leaves the list alone.
    await new Promise((resolve) => setTimeout(resolve, 500))
    await expect(samePane.scrollTop).toBe(777)

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
    await userEvent.click(
      within(canvasElement).getByRole('textbox', { name: 'Search a task' }),
    )
    await waitFor(() =>
      expect(
        page.getByRole('searchbox', { name: 'Search a task' }),
      ).toHaveFocus(),
    )
    // Opened by hand, it goes to the card the row stands at, not to the top.
    const picked = await page.findByRole('button', ninth)
    await waitFor(() => {
      const { scrollTop } = findScrollParent(picked) as HTMLElement
      expect(scrollTop).toBeGreaterThan(600)
    })
  },
}

/**
 * Phone: the list is there at every Back, not only the first, until they close
 * it (FE-746).
 */
export const MobileBackToTheListTwice: Story = {
  ...thereAndBack,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    await openTaskAndGoBack(canvasElement, await ninthInTheList(canvasElement))
    await expectNinthInView(canvasElement)
    await toTheTask(canvasElement)
    goBack(canvasElement)
    await expectNinthInView(canvasElement)

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
    await toTheTask(canvasElement)
    goBack(canvasElement)
    await expectRowAt(canvasElement, storyBrowseTaskPage(12)[8].title)
    await expect(page.queryByRole('dialog')).toBeNull()
  },
}

/**
 * Phone, turned on the task's page: the place in the list was kept with it the
 * other way up, so it is another card's now. The card they opened is in view.
 */
export const MobileBackToTheListTurned: Story = {
  ...thereAndBack,
  play: async ({ canvasElement }) => {
    await userEvent.click(await ninthInTheList(canvasElement))
    await toTheTask(canvasElement)
    const { pathname, search } = window.location
    const place = [`${pathname}${search}#sheet`, 0, window.innerHeight]
    sessionStorage.setItem('slashie.places', JSON.stringify([place]))
    goBack(canvasElement)
    await expectNinthInView(canvasElement)
  },
}

/**
 * Phone, back with the results to be loaded again (the task's page was
 * reloaded): the dialog gives the focus to Close, the card gets it when it is
 * there.
 */
export const MobileBackToTheListLoading: Story = {
  ...phone,
  decorators: [
    withTaskBrowseQuery({ tasks: storyBrowseTaskPage(12), query: 'slow' }),
  ],
  beforeEach: () => {
    rememberSearchPick(storyBrowseTaskPage(12)[8].id)
    rememberListOpen(true)
    markBack('/search')
    return () => {
      clearPlaces()
      forgetListHrefs()
    }
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const close = await page.findByRole('button', { name: 'Close' })
    await waitFor(() => expect(close).toHaveFocus())
    await waitFor(() => expect(page.getByRole('button', ninth)).toHaveFocus())
  },
}

/**
 * Phone, back from a task opened from the row: the map, and no list (FE-746).
 * A list they left open before they came here another way does not count.
 */
export const MobileBackToTheMap: Story = {
  ...thereAndBack,
  beforeEach: () => {
    rememberListOpen(true)
    return thereAndBack.beforeEach()
  },
  play: async ({ canvasElement }) => {
    await expect(wasListOpen()).toBe(false)
    const { title } = storyBrowseTaskPage(1)[0]
    await expectRowAt(canvasElement, title)
    const card = within(canvasElement)
      .getAllByLabelText(`${title}. View task details.`)
      .find((el) => el.checkVisibility()) as HTMLElement
    await openTaskAndGoBack(canvasElement, card)
    await expectRowAt(canvasElement, title)
    await expect(
      within(canvasElement.ownerDocument.body).queryByRole('dialog'),
    ).toBeNull()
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
