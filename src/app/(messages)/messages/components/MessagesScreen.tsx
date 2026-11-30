'use client'

import { Box, VisuallyHidden, useBreakpointValue } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { WEB_MIN_PX } from '@/theme/breakpoints'
import { sdlMotion } from '@/theme/styles'
import { PageContainer } from '@ui'

import bag from '../i11n.json'
import { ThreadList } from './ThreadList'
import { ThreadView } from './ThreadView'

/** Below Chakra `lg`: one pane at a time. */
const COMPACT_MQ = `@media (max-width: ${WEB_MIN_PX - 0.02}px)`
const PUSH_MS = Number.parseInt(sdlMotion.duration.push, 10)
const PUSH = `${sdlMotion.duration.push} ${sdlMotion.easing.push}`

/**
 * On a phone the thread is a pushed screen (FE-621): it slides in from the
 * right over the inbox, and slides back out when you go back. Both panes stay
 * in the page; the one you cannot see is `visibility: hidden` once the slide
 * ends, so it takes no focus and is not read out. A slide that is interrupted
 * turns round from where it is (a CSS transition). Reduced motion: the panes
 * swap at once. From `lg` up the panes sit side by side and none of this
 * applies.
 */
const phonePaneCss = {
  inbox: (open: boolean) => ({
    [COMPACT_MQ]: {
      visibility: open ? 'hidden' : 'visible',
      // Stay visible under the thread until it has covered the inbox.
      transition: `visibility 0s linear ${open ? sdlMotion.duration.push : '0s'}`,
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    },
  }),
  thread: (open: boolean) => ({
    [COMPACT_MQ]: {
      position: 'absolute',
      inset: 0,
      zIndex: 1,
      background: 'var(--chakra-colors-bg-surface)',
      transform: open ? 'translateX(0)' : 'translateX(100%)',
      visibility: open ? 'visible' : 'hidden',
      transition: `transform ${PUSH}, visibility 0s linear ${open ? '0s' : sdlMotion.duration.push}`,
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    },
  }),
} as const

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
  if (threadId !== lastId) {
    setLastId(threadId)
    setLeavingId(threadId == null && isPhone ? lastId : null)
  }
  useEffect(() => {
    if (leavingId == null) return
    const timer = setTimeout(() => setLeavingId(null), PUSH_MS)
    return () => clearTimeout(timer)
  }, [leavingId])
  const paneId = threadId ?? leavingId

  return (
    <PageContainer gutters="lg" h="full">
      <Box
        h="full"
        display="grid"
        gridTemplateColumns={{ base: '1fr', lg: '360px minmax(0, 1fr)' }}
        bg="bg.surface"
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
          borderRightWidth={{ base: 0, lg: '1px' }}
          borderColor="border.default"
          css={phonePaneCss.inbox(open)}
        >
          <ThreadList selectedId={threadId} />
        </Box>
        <Box
          data-messages-pane="thread"
          display="flex"
          flexDirection="column"
          minH={0}
          minW={0}
          css={phonePaneCss.thread(open)}
        >
          <ThreadView key={paneId ?? 'none'} threadId={paneId} />
        </Box>
      </Box>
    </PageContainer>
  )
}
