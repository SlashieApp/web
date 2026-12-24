import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  expectCardStripOnGutters,
  expectCardStripOnTablet,
  expectSearchChromeInContainer,
  expectSearchListColumn,
} from '@/app/(task)/helpers/taskPageRules.testing'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { MOBILE_BOTTOM_NAV_CLEARANCE } from '@/ui/MobileBottomNav/mobileBottomNavLayout'
import {
  boxOf,
  expectPx,
  lines,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'

import { browseDatePresetRange } from '../../../helpers/taskBrowseHelpers'
import { withTaskBrowseStory } from '../../../helpers/taskBrowseStoryDecorator'
import {
  storyBrowseTaskPage,
  storyBrowseTasks,
} from '../../../helpers/taskBrowseStoryFixtures'
import { MobileSearchLayout, WebSearchLayout } from './SearchLayouts'

/** Both layouts fill the screen over the map; a story shows a plain surface. */
const meta = {
  title: 'Search/SearchLayouts',
  component: WebSearchLayout,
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
} satisfies Meta<typeof WebSearchLayout>

export default meta
type Story = StoryObj<typeof meta>

/** A card of the strip stops at 600, less the two page gutters. */
const stripCardWidth = (canvasElement: HTMLElement) =>
  600 - 2 * lines(canvasElement).logo

/** The nearest box round `element` that scrolls when it is too tall. */
function scrollerOf(element: Element) {
  let box = element.parentElement
  while (box && getComputedStyle(box).overflowY !== 'auto') {
    box = box.parentElement
  }
  expect(box, 'a box that scrolls').not.toBeNull()
  return box as HTMLElement
}

const desktop = { globals: { viewport: { value: 'desktop' } } } as const
const phone = { globals: { viewport: { value: 'mobile1' } } } as const
const mobileLayout = { render: () => <MobileSearchLayout /> } as const

/** Desktop: search field, Date and Budget chips and results in a left panel. */
export const WebResults: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '5 tasks near London' })
    await canvas.findByRole('button', { name: /Mount a 55-inch TV/ })
    // Beside the map, every card says its price (FE-703).
    await expect(
      [...canvasElement.querySelectorAll('[data-task-card-price]')].map(
        (price) => price.firstChild?.textContent,
      ),
    ).toEqual(['£120', '£18', '£60', 'Open budget', '£25'])
  },
}

/** Desktop with a task selected: its card expands with the details arrow. */
export const WebSelected: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory({ selectedTaskId: 'browse-task-2' })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('link', { name: 'View task' })
  },
}

/** Desktop while the first page loads: skeleton title and cards. */
export const WebLoading: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory({ query: 'loading' })],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[aria-busy]')).not.toBeNull(),
    )
  },
}

/** Desktop with a search that matches nothing: empty state, Clear filters. */
export const WebNoResults: Story = {
  ...desktop,
  decorators: [
    withTaskBrowseStory({
      tasks: [],
      initialState: { searchText: 'chandelier' },
    }),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Clear filters' })
  },
}

/** Desktop after the request failed: a warning row with Try again. */
export const WebLoadFailed: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory({ query: 'error' })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Try again' })
  },
}

/** Desktop with search, date and budget applied: active chips and Clear all. */
export const WebWithFilters: Story = {
  ...desktop,
  decorators: [
    withTaskBrowseStory({
      initialState: { searchText: 'tv' },
      dateFilter: browseDatePresetRange('week'),
      budget: { min: '50', max: '200' },
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Remove Date filter' })
    await canvas.findByRole('button', { name: 'Remove Budget filter' })
  },
}

/** Desktop with a full page of results: "100+ tasks" and Load more. */
export const WebHasMore: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory({ tasks: storyBrowseTaskPage() })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: '100+ tasks near London' })
  },
}

/** Desktop after the map was panned: "Search this area" floats at the bottom. */
export const WebSearchThisArea: Story = {
  ...desktop,
  decorators: [withTaskBrowseStory({ searchThisArea: true })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', {
      name: 'Search this area',
    })
  },
}

/** The narrowest desktop: the button is centred in the map beside the list, not over the list. */
export const WebSearchThisArea1024: Story = {
  ...viewportAt(1024, 768),
  decorators: [withTaskBrowseStory({ searchThisArea: true })],
  play: async ({ canvasElement }) => {
    const button = boxOf(
      await within(canvasElement).findByRole('button', {
        name: 'Search this area',
      }),
    )
    const list = boxOf(
      canvasElement.querySelector('[data-search-list-column]') as Element,
    )
    expect(button.left).toBeGreaterThan(list.right)
    expectPx((button.left + button.right) / 2, (list.right + 1024) / 2)
  },
}

/** Phone: logo, search bar and chips on top, the task cards at the bottom. */
export const MobileResults: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [withTaskBrowseStory({ isDesktop: false })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(storyBrowseTasks[0].title)
    await canvas.findByRole('textbox', { name: 'Search a task' })
  },
}

/** Phone with a task selected: the card strip scrolls to it. */
export const MobileSelected: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [
    withTaskBrowseStory({ isDesktop: false, selectedTaskId: 'browse-task-3' }),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(storyBrowseTasks[2].title)
  },
}

/** Phone while the first page loads: one skeleton card. */
export const MobileLoading: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [withTaskBrowseStory({ isDesktop: false, query: 'loading' })],
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[aria-busy]')).not.toBeNull(),
    )
  },
}

/** Phone with a search that matches nothing: the empty-state card. */
export const MobileNoResults: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [
    withTaskBrowseStory({
      isDesktop: false,
      tasks: [],
      initialState: { searchText: 'chandelier' },
    }),
  ],
  play: async ({ canvasElement }) => {
    const clear = await within(canvasElement).findByRole('button', {
      name: 'Clear filters',
    })
    // It fits here, so it stands whole at the foot and does not scroll.
    const room = scrollerOf(clear)
    expect(room.scrollHeight).toBeLessThanOrEqual(room.clientHeight + 1)
  },
}

/** Phone with a search applied: the bar shows it and filter chips sit below. */
export const MobileWithFilters: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [
    withTaskBrowseStory({
      isDesktop: false,
      initialState: { searchText: 'tv' },
      dateFilter: browseDatePresetRange('week'),
    }),
  ],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Clear all' })
  },
}

/** Phone after the map was panned: "Search this area" sits above the cards. */
export const MobileSearchThisArea: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [withTaskBrowseStory({ isDesktop: false, searchThisArea: true })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', {
      name: 'Search this area',
    })
  },
}

/** Phone: tapping the search bar opens the search sheet over the screen. */
export const MobileSheetOpen: Story = {
  ...phone,
  ...mobileLayout,
  decorators: [withTaskBrowseStory({ isDesktop: false })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('textbox', { name: 'Search a task' }),
    )
    const sheet = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
    )
    // The phone's list and carousel leave the price to the pins (Ryan 22 Dec).
    await within(sheet).findByRole('button', { name: /Mount a 55-inch TV/ })
    await expect(
      canvasElement.ownerDocument.querySelector('[data-task-card-price]'),
    ).toBeNull()
  },
}

// ------------------------------------------------ layout rules (FE-493)

/**
 * R4 and R5 on a desktop window: the list column over the map starts on the
 * logo line and is 460 wide, inside the page container (the map itself runs
 * edge to edge).
 */
function webOnTheLines(width: number): Story {
  return {
    ...viewportAt(width),
    decorators: [withTaskBrowseStory()],
    play: async ({ canvasElement }) => {
      await within(canvasElement).findByRole('button', {
        name: /Mount a 55-inch TV/,
      })
      expectSearchListColumn(canvasElement, width)
    },
  }
}

export const WebOnTheLines1024: Story = webOnTheLines(1024)
export const WebOnTheLines1366: Story = webOnTheLines(1366)
export const WebOnTheLines1920: Story = webOnTheLines(1920)

/**
 * R5 on a phone and a tablet: the logo, search bar and chips over the map sit
 * in the page container; on a phone the first card sits on the gutters, on a
 * tablet the strip's window is the gutters (24) and the cards snap centred in
 * it with the next one peeking in.
 */
function mobileOnTheLines(
  width: number,
  cards: 'phone' | 'tablet' | false,
): Story {
  return {
    ...viewportAt(width),
    ...mobileLayout,
    decorators: [withTaskBrowseStory({ isDesktop: false })],
    play: async ({ canvasElement }) => {
      const title = await within(canvasElement).findByText(
        storyBrowseTasks[0].title,
      )
      expectSearchChromeInContainer(canvasElement, width)
      if (cards === 'phone') expectCardStripOnGutters(canvasElement, width)
      if (cards === 'tablet') {
        expectCardStripOnTablet(canvasElement, width)
        const card = title.closest('[style*="touch-action"]') as Element
        expectPx(boxOf(card).width, stripCardWidth(canvasElement))
      }
    },
  }
}

export const MobileOnTheLines390: Story = mobileOnTheLines(390, 'phone')
export const MobileOnTheLines768: Story = mobileOnTheLines(768, 'tablet')
export const MobileOnTheLines820: Story = mobileOnTheLines(820, 'tablet')
export const MobileOnTheLines1023: Story = mobileOnTheLines(1023, 'tablet')

/** Tablet while the first page loads: the skeleton is as wide as the card that takes its place. */
export const MobileLoading768: Story = {
  ...viewportAt(768),
  ...mobileLayout,
  decorators: [withTaskBrowseStory({ isDesktop: false, query: 'loading' })],
  play: async ({ canvasElement }) => {
    const skeleton = await waitFor(() => {
      const card = canvasElement.querySelector('[aria-busy] > *')
      expect(card).not.toBeNull()
      return card as Element
    })
    expectPx(boxOf(skeleton).width, stripCardWidth(canvasElement))
  },
}

// ------------------------------------------------ the logo row (FE-689)

/**
 * The top row on a small phone: the logo exactly in the middle, Get app at the
 * end of the row, and a clear gap between them. Where its words do not fit, Get
 * app is an icon that still answers to its name.
 */
function logoRow(
  width: number,
  locale: 'en' | 'zh-hk',
  shows: 'words' | 'icon',
): Story {
  const { parameters, globals } = viewportAt(width)
  const words = { en: 'Get app', 'zh-hk': '下載應用程式' }[locale]
  const pathname = { en: '/search', 'zh-hk': '/zh-hk/search' }[locale]
  return {
    globals,
    parameters: { ...parameters, nextjs: { navigation: { pathname } } },
    ...mobileLayout,
    decorators: [
      withTaskBrowseStory({ isDesktop: false }),
      (Story) => (
        <LocaleProvider>
          <Story />
        </LocaleProvider>
      ),
    ],
    play: async ({ canvasElement }) => {
      const getApp = await within(canvasElement).findByRole('button', {
        name: words,
      })
      const logo = boxOf(
        await waitFor(() => {
          const image = canvasElement.querySelector('button img') as Element
          expect(boxOf(image).width).toBeGreaterThan(100)
          return image
        }),
      )
      const button = boxOf(getApp)
      expectPx((logo.left + logo.right) / 2, width / 2, 'the logo is centred')
      expectPx(button.right, lines(canvasElement).menu, 'Get app ends the row')
      expect(button.left - logo.right, 'a clear gap').toBeGreaterThanOrEqual(6)
      expect(getApp.scrollWidth).toBeLessThanOrEqual(getApp.clientWidth)
      const label = boxOf(within(getApp).getByText(words)).width
      if (shows === 'words') expect(label).toBeGreaterThan(50)
      else expect(label).toBeLessThanOrEqual(1)
    },
  }
}

export const MobileLogoRow320: Story = logoRow(320, 'en', 'words')
export const MobileLogoRowChinese320: Story = logoRow(320, 'zh-hk', 'icon')
export const MobileLogoRowChinese360: Story = logoRow(360, 'zh-hk', 'icon')
export const MobileLogoRowChinese390: Story = logoRow(390, 'zh-hk', 'words')

// ------------------------------------------------ short windows (FE-737)

/** The room the bottom bar takes from the screen in the app. */
const withBottomBarRoom: Story['decorators'] = [
  (Story) => (
    <Box
      flex={1}
      minH={0}
      display="flex"
      flexDirection="column"
      pb={MOBILE_BOTTOM_NAV_CLEARANCE}
    >
      <Story />
    </Box>
  ),
]

/**
 * A phone on its side, with nothing found: the card is taller than the room
 * between the chips and the bottom bar. It starts under the chips and scrolls,
 * and its button can be reached.
 */
export const MobileShortNoResults: Story = {
  ...viewportAt(844, 390),
  ...mobileLayout,
  decorators: [
    withTaskBrowseStory({
      isDesktop: false,
      tasks: [],
      initialState: { searchText: 'chandelier' },
    }),
    ...withBottomBarRoom,
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const clear = await canvas.findByRole('button', { name: 'Clear filters' })
    const chips = canvas.getByRole('button', { name: 'Clear all' })
    const room = scrollerOf(clear)
    // The page measures the chrome a frame after it is drawn.
    await waitFor(() => expect(gapBelow(chips, room)).toBeGreaterThanOrEqual(0))
    room.scrollTop = room.scrollHeight
    const { top, bottom } = room.getBoundingClientRect()
    expect(clear.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom)
    expect(clear.getBoundingClientRect().top).toBeGreaterThanOrEqual(top)
  },
}
