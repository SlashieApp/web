import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { type ReactNode, useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { storyTaskDetail } from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { AppShellBody } from '@/ui/AppShell/AppShellBody'
import { FeedbackDialogProvider } from '@/ui/FeedbackDialog/FeedbackDialogProvider'
import {
  boxOf,
  expectPx,
  expectWindowWidth,
  lines,
  viewportAt,
} from '@/ui/PageContainer/pageLines.testing'
import { MessagesScreen } from './MessagesScreen'

import { messagesStory } from './messagesStoryDecorator'
import {
  LONG_NAME,
  STORY_THREAD_ID,
  bookedConversation,
  longNamesThread,
  sampleThreads,
  taskThread,
} from './messagesStoryFixtures'

const items = bookedConversation('owner')
const open = taskThread('owner', { unreadCount: 1 }, items)
const inbox = { threads: [open, ...sampleThreads.slice(1)], unreadCount: 1 }
const FRAME = { height: '640px', task: storyTaskDetail() } as const

const meta = {
  title: 'Messages/MessagesScreen',
  component: MessagesScreen,
  parameters: { layout: 'fullscreen' },
  args: { threadId: null },
} satisfies Meta<typeof MessagesScreen>

export default meta
type Story = StoryObj<typeof meta>

/** Desktop, nothing open: the inbox beside a prompt to choose a conversation. */
export const InboxOnly: Story = {
  decorators: messagesStory({ viewer: 'owner', inbox, ...FRAME }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'Choose a conversation to read it.',
      ),
    ).toBeVisible()
  },
}

/** Desktop, a conversation open: inbox on the left, the thread on the right. */
export const ThreadOpen: Story = {
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByRole('log')).toBeVisible()
    await expect(
      canvas.getByRole('textbox', { name: 'Message Jordan Lee' }),
    ).toBeVisible()
    // The page opened on it, so nothing moves in.
    await expect(canvasElement.querySelector('[data-arrives]')).toBeNull()
  },
}

/**
 * Desktop: a search that leaves the open conversation out of the list. The
 * list drops its row, and the conversation stays open on the right.
 */
export const SearchLeavesOpenThreadOut: Story = {
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(
      await canvas.findByRole('searchbox', { name: 'Search messages' }),
      'garden',
    )
    // The list is the navigation; the conversation's header links to Jordan too.
    const list = within(canvas.getByRole('navigation', { name: 'Messages' }))
    await waitFor(() =>
      expect(list.queryByRole('link', { name: /Jordan Lee/ })).toBeNull(),
    )
    await expect(
      list.getByRole('link', { name: /2 workers quoted/ }),
    ).toBeVisible()
    await expect(await canvas.findByRole('log')).toBeVisible()
    await expect(
      canvas.getByRole('textbox', { name: 'Message Jordan Lee' }),
    ).toBeVisible()
  },
}

/** Desktop: the open thread failed to load, with the inbox still usable. */
export const ThreadLoadFailed: Story = {
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    threadRequest: 'failed',
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', { name: 'Try again' }),
    ).toBeVisible()
  },
}

/**
 * FE-746: a message sent as the connection drops stays in the conversation
 * with its words, says so, and a tap sends it again.
 */
export const NotSentKeepsTheMessage: Story = {
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    responses: { SendMessage: { kind: 'networkError' } },
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const here = window.location.href
    const log = within(await canvas.findByRole('log'))
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Message Jordan Lee' }),
      'Is nine still fine?{Enter}',
    )
    const retry = await log.findByRole('button', {
      name: 'Not sent. Tap to try again.',
    })
    // The bubble fades in.
    await waitFor(() =>
      expect(log.getByText('Is nine still fine?')).toBeVisible(),
    )

    await userEvent.click(retry)
    await expect(
      await log.findByRole('button', { name: 'Not sent. Tap to try again.' }),
    ).toBeVisible()
    await expect(log.getAllByText('Is nine still fine?')).toHaveLength(1)
    await expect(window.location.href).toBe(here)
  },
}

const longInbox = {
  threads: Array.from({ length: 30 }, (_, index) => ({
    ...sampleThreads[index % sampleThreads.length],
    id: `long-${index}`,
  })),
  unreadCount: 0,
}

/**
 * Stands in for the route: the layout keeps the screen mounted and only the
 * thread in the URL changes. A click on a row's link, or on Back, sets it here.
 */
function ScreenWithRoute({
  startId = null,
  shell = ({ screen }) => screen,
}: {
  startId?: string | null
  /** What the route's layout puts round the screen. */
  shell?: (parts: { screen: ReactNode; pathname: string }) => ReactNode
}) {
  const [threadId, setThreadId] = useState(startId)
  return (
    <div
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      onClickCapture={(event) => {
        const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
          'a[href^="/messages"]',
        )
        if (link) setThreadId(link.getAttribute('href')?.split('/')[2] ?? null)
      }}
    >
      {shell({
        screen: <MessagesScreen threadId={threadId} />,
        pathname: threadId ? `/messages/${threadId}` : '/messages',
      })}
    </div>
  )
}

/** The screen in the app's shell, with its bottom bar, as the site has it. */
function ScreenInShell({ startId }: { startId?: string }) {
  return (
    <FeedbackDialogProvider onSubmit={async () => true}>
      <ScreenWithRoute
        startId={startId}
        shell={({ screen, pathname }) => (
          <PathnameContext.Provider value={pathname}>
            <AppShellBody>{screen}</AppShellBody>
          </PathnameContext.Provider>
        )}
      />
    </FeedbackDialogProvider>
  )
}

/**
 * Desktop, a long list scrolled down: opening a conversation, then another,
 * leaves the list where it was (FE-376).
 */
export const LongListKeepsItsPlace: Story = {
  decorators: messagesStory({
    viewer: 'owner',
    inbox: longInbox,
    threadRequest: 'loading',
    ...FRAME,
  }),
  render: () => <ScreenWithRoute />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const nav = await canvas.findByRole('navigation', { name: 'Messages' })
    const scroller = nav.parentElement as HTMLElement
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    scroller.scrollTop = 600
    const place = scroller.scrollTop
    await expect(place).toBeGreaterThan(0)

    // Rows fully in view, so the click itself has no reason to scroll.
    const box = scroller.getBoundingClientRect()
    const inView = Array.from(
      nav.querySelectorAll<HTMLAnchorElement>('a[href^="/messages/"]'),
    ).filter((row) => {
      const rect = row.getBoundingClientRect()
      return rect.top >= box.top && rect.bottom <= box.bottom
    })
    await expect(inView.length).toBeGreaterThan(1)

    for (const row of inView.slice(0, 2)) {
      await userEvent.click(row)
      await waitFor(() => expect(row).toHaveAttribute('aria-current', 'page'))
      await expect(nav.isConnected).toBe(true)
      await expect(scroller.scrollTop).toBe(place)
    }
  },
}

/** Phones, nothing open: the inbox fills the screen. */
export const PhoneInbox: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: messagesStory({ viewer: 'owner', inbox, height: '560px' }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('link', {
        name: /Mount bookshelf on living room wall/,
      }),
    ).toBeVisible()
  },
}

/** Phones, a conversation open: the thread replaces the inbox. */
export const PhoneThread: Story = {
  args: { threadId: STORY_THREAD_ID },
  globals: { viewport: { value: 'mobile1' } },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    task: storyTaskDetail(),
    height: '560px',
  }),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('textbox', {
        name: 'Message Jordan Lee',
      }),
    ).toBeVisible()
  },
}

const inboxPaneOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-messages-pane="inbox"]') as HTMLElement

/**
 * The smallest phone with long names: the inbox stays as wide as the screen,
 * and every line ends with an ellipsis instead of pushing the time out.
 */
export const LongNamesSmallPhone: Story = {
  ...viewportAt(320),
  decorators: messagesStory({
    viewer: 'owner',
    inbox: {
      threads: ['long-a', 'long-b'].map((id) => longNamesThread({ id })),
      unreadCount: 0,
    },
    height: '560px',
  }),
  play: async ({ canvasElement }) => {
    expectWindowWidth(canvasElement, 320)
    const [name] = await within(canvasElement).findAllByText(LONG_NAME)
    const pane = inboxPaneOf(canvasElement)
    await expect(boxOf(pane).width).toBe(320)
    await expect(pane.scrollWidth).toBe(320)
    // One line, cut at its end.
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth)
    const time = name.nextElementSibling as HTMLElement
    expectPx(boxOf(time).right, 320 - 16, 'the time ends on the gutter')
    await expect(boxOf(name).right).toBeLessThan(boxOf(time).left)
  },
}

/**
 * A phone held sideways: the whole inbox scrolls, so the title and the search
 * leave with the rows instead of taking a third of the screen. The search
 * field is the same one throughout, and keeps the focus while you type.
 */
export const SidewaysPhoneInbox: Story = {
  ...viewportAt(844, 390),
  decorators: messagesStory({
    viewer: 'owner',
    inbox: longInbox,
    height: '100vh',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = await canvas.findByRole('searchbox', {
      name: 'Search messages',
    })
    const pane = inboxPaneOf(canvasElement)
    await userEvent.type(field, 'garden')
    await expect(field).toHaveFocus()
    await expect(field).toHaveValue('garden')
    await userEvent.clear(field)

    const rows = await canvas.findAllByRole('link', { name: /Garden tidy-up/ })
    const last = rows.at(-1) as HTMLElement
    pane.scrollTop = pane.scrollHeight
    const { top, bottom } = pane.getBoundingClientRect()
    await expect(last.getBoundingClientRect().top).toBeLessThan(bottom)
    await expect(field.isConnected).toBe(true)
    await expect(field.getBoundingClientRect().bottom).toBeLessThan(top)
  },
}

/** The inbox and chat panel: the page container's one child. */
function panelOf(canvasElement: HTMLElement) {
  const panel = canvasElement.querySelector(
    '[data-page-container]',
  )?.firstElementChild
  if (!panel) throw new Error('Messages panel not found')
  return panel
}

/**
 * R7: from lg the panel sits inside the container gutters, so its edges are
 * the site header's logo line and menu line (FE-457). The inbox is 360 wide
 * with the chat beside it.
 */
async function expectPanelInsideGutters(
  canvasElement: HTMLElement,
  width: number,
) {
  expectWindowWidth(canvasElement, width)
  await within(canvasElement).findByRole('log')
  const { logo, menu } = lines(canvasElement)
  const panel = boxOf(panelOf(canvasElement))
  expectPx(panel.left, logo, 'the panel starts on the logo line')
  expectPx(panel.right, menu, 'and ends on the menu line')
  const inbox = within(canvasElement).getByRole('navigation', {
    name: 'Messages',
  })
  expectPx(boxOf(inbox).left, logo + 1, 'the inbox is the left column')
}

/** Lg (1024): gutters 32. */
export const InsideGuttersLg: Story = {
  ...viewportAt(1024),
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    ...FRAME,
  }),
  play: ({ canvasElement }) => expectPanelInsideGutters(canvasElement, 1024),
}

/** 1366: the container is 80rem and centred, the panel is 1216 wide. */
export const InsideGutters1366: Story = {
  ...viewportAt(1366),
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    await expectPanelInsideGutters(canvasElement, 1366)
    expectPx(boxOf(panelOf(canvasElement)).width, 1216)
  },
}

/** 1920: the panel stays on the logo and menu lines, the page background shows either side. */
export const InsideGutters1920: Story = {
  ...viewportAt(1920),
  args: { threadId: STORY_THREAD_ID },
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    ...FRAME,
  }),
  play: async ({ canvasElement }) => {
    await expectPanelInsideGutters(canvasElement, 1920)
    expectPx(boxOf(panelOf(canvasElement)).width, 1216)
  },
}

/** Below lg the panel has no gutters: it runs edge to edge, as the phone inbox does. */
export const EdgeToEdgeOnPhone: Story = {
  ...viewportAt(390),
  decorators: messagesStory({ viewer: 'owner', inbox, height: '560px' }),
  play: async ({ canvasElement }) => {
    expectWindowWidth(canvasElement, 390)
    await within(canvasElement).findByRole('link', {
      name: /Mount bookshelf on living room wall/,
    })
    const panel = boxOf(panelOf(canvasElement))
    expectPx(panel.left, 0)
    expectPx(panel.right, 390)
  },
}

/** Tablet portrait (820, below lg): still no gutters. */
export const EdgeToEdgeOnTablet: Story = {
  ...viewportAt(820),
  decorators: messagesStory({ viewer: 'owner', inbox, height: '560px' }),
  play: async ({ canvasElement }) => {
    expectWindowWidth(canvasElement, 820)
    await within(canvasElement).findByRole('link', {
      name: /Mount bookshelf on living room wall/,
    })
    const panel = boxOf(panelOf(canvasElement))
    expectPx(panel.left, 0)
    expectPx(panel.right, 820)
  },
}

const phoneShell: Story = {
  ...viewportAt(390),
  decorators: messagesStory({
    viewer: 'owner',
    inbox,
    thread: open,
    items,
    task: storyTaskDetail(),
    height: '100vh',
  }),
  render: () => <ScreenInShell />,
}

const threadPaneOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-messages-pane="thread"]') as HTMLElement

/** By its label, not its role: covered, it has none. */
const bottomBar = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(
    'nav[aria-label="Primary navigation"]',
  ) as HTMLElement

/**
 * FE-747, phones: a thread slides over the inbox and the bottom bar. Neither
 * pane changes height and the message box holds its place, there and back.
 * Focus goes to Back in the thread, then to the row it was opened from.
 */
export const PhoneThreadCoversTheBar: Story = {
  ...phoneShell,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const row = await canvas.findByRole('link', { name: /Jordan Lee/ })
    const panes = [inboxPaneOf(canvasElement), threadPaneOf(canvasElement)]
    const heights = () => panes.map((pane) => pane.offsetHeight)
    const bar = bottomBar(canvasElement)
    const atRest = heights()
    await expect(bar).toBeVisible()
    await expect(atRest).toEqual([window.innerHeight - 96, window.innerHeight])

    await userEvent.click(row)
    const back = canvas.getByRole('link', { name: 'Back to messages' })
    await expect(back).toHaveFocus()
    await expect(bar).toHaveProperty('inert', true)
    await expect(heights()).toEqual(atRest)
    await expect(panes[1].getAnimations()).not.toEqual([])
    await waitFor(() => expect(bar).not.toBeVisible())
    await waitFor(() => expect(panes[0]).not.toBeVisible())
    const box = canvas.getByRole('textbox', { name: 'Message Jordan Lee' })
    const boxTop = () => box.getBoundingClientRect().top
    const top = boxTop()

    await userEvent.click(back)
    await expect(boxTop()).toBe(top)
    await expect(heights()).toEqual(atRest)
    await expect(row).toHaveFocus()
    await expect(bar).toHaveProperty('inert', false)
    await waitFor(() => expect(panes[1]).not.toBeVisible())
    await expect(bar).toBeVisible()
    await expect(row).toHaveFocus()
  },
}

/** FE-747, phones: opened by its address, a thread has no bar and moves no focus. */
export const PhoneThreadByItsAddress: Story = {
  ...phoneShell,
  render: () => <ScreenInShell startId={STORY_THREAD_ID} />,
  play: async ({ canvasElement }) => {
    const pane = threadPaneOf(canvasElement)
    const bar = bottomBar(canvasElement)
    await expect(bar).not.toBeVisible()
    await expect(bar.getAnimations({ subtree: true })).toEqual([])
    await expect(pane.getAnimations()).toEqual([])
    await expect(pane).toBeVisible()
    await expect(document.body).toHaveFocus()
    // At rest a new place is taken at once, as when the window crosses `lg`.
    await expect(getComputedStyle(pane).transitionProperty).toBe('none')
  },
}

/** Desktop: a conversation chosen from the inbox moves into its pane. */
export const ChosenThreadArrives: Story = {
  ...phoneShell,
  ...viewportAt(1280),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('link', { name: /Jordan Lee/ }),
    )
    await canvas.findByRole('log')
    await expect(canvasElement.querySelector('[data-arrives]')).not.toBeNull()
  },
}

/**
 * A phone held sideways, a keyboard and a long inbox: Back goes to the row of
 * the thread that was left, and the list scrolls until it shows.
 */
export const PhoneBackToARowOutOfSight: Story = {
  ...phoneShell,
  ...viewportAt(844, 390),
  decorators: messagesStory({
    viewer: 'owner',
    inbox: longInbox,
    threadRequest: 'loading',
    height: '100vh',
  }),
  render: () => <ScreenInShell startId="long-21" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const back = await canvas.findByRole('link', { name: 'Back to messages' })
    back.focus()
    await userEvent.keyboard('{Enter}')
    const inboxPane = inboxPaneOf(canvasElement)
    const row = inboxPane.querySelector(
      '[data-thread-row="long-21"]',
    ) as HTMLElement
    await expect(row).toHaveFocus()
    const [view, at] = [inboxPane, row].map((el) => el.getBoundingClientRect())
    await expect(at.top).toBeGreaterThanOrEqual(view.top)
    await expect(at.bottom).toBeLessThanOrEqual(view.bottom)
    // The list alone moved: neither pane went sideways.
    await expect(inboxPane.parentElement).toHaveProperty('scrollLeft', 0)
  },
}

/** The thread's request fails after a while, and again after Try again. */
const failsLate = messagesStory({
  viewer: 'owner',
  inbox,
  threadRequest: 'loading',
  responses: { MessageThread: { kind: 'networkError', afterMs: 300 } },
  height: '100vh',
})

/**
 * A thread opened from the inbox has the focus on Back. When it can't load,
 * Back goes with the header and the focus is on Try again, each time.
 */
export const PhoneThreadThatFailsKeepsFocus: Story = {
  ...phoneShell,
  decorators: failsLate,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('link', { name: /Jordan Lee/ }),
    )
    await expect(
      canvas.getByRole('link', { name: 'Back to messages' }),
    ).toHaveFocus()
    const again = await canvas.findByRole('button', { name: 'Try again' })
    await expect(again).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(again).not.toBeInTheDocument())
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Try again' })).toHaveFocus(),
    )
  },
}

/** Opened by its address, a thread that can't load moves no focus either. */
export const ThreadByItsAddressFails: Story = {
  ...phoneShell,
  decorators: failsLate,
  render: () => <ScreenInShell startId={STORY_THREAD_ID} />,
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Try again' })
    await expect(document.body).toHaveFocus()
  },
}
