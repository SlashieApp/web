'use client'

import { Box, VisuallyHidden, useBreakpointValue } from '@chakra-ui/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { COMPACT_MQ, SHORT_MQ } from '@/theme/breakpoints'
import { WHILE_TYPING } from '@/theme/safeArea'
import { sdlMotion } from '@/theme/styles'
import { MOBILE_BOTTOM_NAV_CLEARANCE, PageContainer } from '@ui'

import bag from '../i11n.json'
import { ThreadList } from './ThreadList'
import { ThreadView } from './ThreadView'

/** Below Chakra `lg`: one pane at a time. */
const ONE_PANE = `@media ${COMPACT_MQ}`
const PUSH_MS = Number.parseInt(sdlMotion.duration.push, 10)
const PUSH = `${sdlMotion.duration.push} ${sdlMotion.easing.push}`
const FADE_MS = sdlMotion.duration.base

/**
 * On a phone the thread is a pushed screen (FE-621): it slides in from the
 * right over the inbox, and slides back out when you go back. Both panes stay
 * in the page; the one you cannot see is `visibility: hidden` once the slide
 * ends, so it takes no focus and is not read out. A slide that is interrupted
 * turns round from where it is (a CSS transition). Reduced motion: the thread
 * fades in and out where it is. From `lg` up the panes sit side by side and
 * none of this applies. At rest there is no transition, so a window dragged
 * across `lg` puts each pane in its place at once.
 *
 * The bottom bar is over both panes, so it is covered by the same slide
 * (`MobileBottomNav`), and the inbox keeps the bar's room itself: neither pane
 * changes height as a thread opens or closes (FE-747).
 */
const phonePaneCss = {
  inbox: (open: boolean, sliding: boolean) => ({
    [ONE_PANE]: {
      visibility: open ? 'hidden' : 'visible',
      // Stay visible under the thread until it has covered the inbox.
      transition: sliding
        ? `visibility 0s linear ${open ? sdlMotion.duration.push : '0s'}`
        : 'none',
      '@media (prefers-reduced-motion: reduce)': {
        transitionDelay: open ? FADE_MS : '0s',
      },
    },
    // The bar steps aside for the keyboard, and so does its room.
    [WHILE_TYPING]: { marginBottom: 0 },
  }),
  thread: (open: boolean, sliding: boolean) => ({
    [ONE_PANE]: {
      position: 'absolute',
      inset: 0,
      zIndex: 1,
      background: 'var(--chakra-colors-bg-surface)',
      transform: open ? 'translateX(0)' : 'translateX(100%)',
      visibility: open ? 'visible' : 'hidden',
      transition: sliding
        ? `transform ${PUSH}, visibility 0s linear ${open ? '0s' : sdlMotion.duration.push}`
        : 'none',
      '@media (prefers-reduced-motion: reduce)': {
        transform: 'none',
        opacity: open ? 1 : 0,
        transition: sliding
          ? `opacity ${FADE_MS} ${sdlMotion.easing.standard}, visibility 0s linear ${open ? '0s' : FADE_MS}`
          : 'none',
      },
    },
  }),
} as const

/**
 * In a short window (a phone held sideways, a page zoomed in) the whole inbox
 * scrolls: pinned, its title and search would leave a sliver for the rows.
 * `ThreadList` lets the rows run on there.
 */
const inboxScrollCss = {
  [`@media ${SHORT_MQ}`]: { overflowY: 'auto' },
} as const

/**
 * With one pane at a time, focus goes with the slide (FE-747): to Back in the
 * thread that opened, or to the row of the thread that was left. Opened by its
 * address, a thread moves no focus. A finger or a mouse gets no focus ring.
 */
function useFocusFollowsPane(threadId: string | null) {
  const screenRef = useRef<HTMLDivElement>(null)
  const shownIdRef = useRef(threadId)
  const pointerRef = useRef(false)

  useLayoutEffect(() => {
    const leftId = shownIdRef.current
    shownIdRef.current = threadId
    if (threadId === leftId || !window.matchMedia(COMPACT_MQ).matches) return
    const pane = screenRef.current?.querySelector<HTMLElement>(
      `[data-messages-pane="${threadId ? 'thread' : 'inbox'}"]`,
    )
    if (!pane) return
    let target = pane.querySelector<HTMLElement>(
      threadId
        ? 'a[href$="/messages"]'
        : `[data-thread-row="${CSS.escape(leftId ?? '')}"]`,
    )
    if (!target) {
      // Nothing to name it by yet, or a search has left its row out.
      pane.tabIndex = -1
      target = pane
    }
    const byKeyboard = !pointerRef.current
    target.focus({
      preventScroll: true,
      focusVisible: byKeyboard,
    } as FocusOptions)
    // A message sent from the thread has moved its row to the top of the list.
    if (byKeyboard && !threadId) target.scrollIntoView({ block: 'nearest' })
  }, [threadId])

  return {
    ref: screenRef,
    onPointerDownCapture: () => {
      pointerRef.current = true
    },
    onKeyDownCapture: () => {
      pointerRef.current = false
    },
  }
}

/**
 * Messages (FE-202). Desktop: inbox and the open thread side by side, in the
 * page container inside its gutters, so the panel's edges line up with the
 * header's logo and menu (FE-457). Mobile: the inbox, then the thread full
 * screen, pushed over it.
 */
export function MessagesScreen({ threadId }: { threadId: string | null }) {
  const t = useI11n(bag)
  const open = Boolean(threadId)
  const isPhone =
    useBreakpointValue({ base: true, lg: false }, { fallback: 'lg' }) ?? false

  // On a phone the thread you leave stays in its pane while it slides away.
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const [lastId, setLastId] = useState(threadId)
  // Which move this is; 0 is the page as it opened, where nothing moves.
  const [move, setMove] = useState(0)
  const [restedAt, setRestedAt] = useState(0)
  if (threadId !== lastId) {
    setLastId(threadId)
    setLeavingId(threadId == null && isPhone ? lastId : null)
    setMove(move + 1)
  }
  const sliding = move !== restedAt
  useEffect(() => {
    const timer = setTimeout(() => {
      setLeavingId(null)
      setRestedAt(move)
    }, PUSH_MS)
    return () => clearTimeout(timer)
  }, [move])
  const paneId = threadId ?? leavingId
  const focusFollowsPane = useFocusFollowsPane(threadId)

  return (
    <PageContainer gutters="lg" h="full">
      <Box
        {...focusFollowsPane}
        h="full"
        display="grid"
        // `minmax(0, …)`: a name on one line must not widen the pane.
        gridTemplateColumns={{
          base: 'minmax(0, 1fr)',
          lg: '360px minmax(0, 1fr)',
        }}
        // Below lg each pane has its own: the bar's room is the page's colour.
        bg={{ base: 'transparent', lg: 'bg.surface' }}
        borderXWidth={{ base: 0, lg: '1px' }}
        borderColor="border.default"
        position="relative"
        overflow={{ base: 'hidden', lg: 'visible' }}
      >
        {/* Phones show one pane at a time, so the h1 can't live in either. */}
        <VisuallyHidden as="h1">{t.title}</VisuallyHidden>
        <Box
          data-messages-pane="inbox"
          display="flex"
          flexDirection="column"
          minH={0}
          mb={{ base: MOBILE_BOTTOM_NAV_CLEARANCE, lg: 0 }}
          bg="bg.surface"
          _focusVisible={{ outline: 'none' }}
          borderRightWidth={{ base: 0, lg: '1px' }}
          borderColor="border.default"
          css={{ ...phonePaneCss.inbox(open, sliding), ...inboxScrollCss }}
        >
          <ThreadList selectedId={threadId} />
        </Box>
        <Box
          data-messages-pane="thread"
          display="flex"
          flexDirection="column"
          minH={0}
          minW={0}
          _focusVisible={{ outline: 'none' }}
          css={phonePaneCss.thread(open, sliding)}
        >
          <ThreadView
            key={paneId ?? 'none'}
            threadId={paneId}
            arrives={move > 0}
          />
        </Box>
      </Box>
    </PageContainer>
  )
}
