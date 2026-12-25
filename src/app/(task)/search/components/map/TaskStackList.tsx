'use client'

import { Box, Stack, Text, chakra } from '@chakra-ui/react'
import { type ReactNode, useEffect, useRef } from 'react'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import {
  sdlMotion,
  sdlPressActiveCss,
  sdlTransitionWithPress,
} from '@/theme/styles'
import { MAIN_CONTENT_ID } from '@/ui/SkipLink/mainContent'
import { Drawer } from '@ui'

import type { TaskMapStack, TaskMapTask } from '../../../components/ui/TaskMap'
import bag from './i11n.json'

const CARD_W = 288
const CARD_MAX_H = 320
const CARD_GAP_PX = 32
/** The card stays this far from the edges of the window. */
const CARD_EDGE_PX = 16

type TaskStackListProps = {
  stack: TaskMapStack | null
  /** Current map tasks; ids no longer in the list (filters changed) drop out. */
  tasks: readonly TaskMapTask[]
  isDesktop: boolean
  onSelect: (taskId: string) => void
  onClose: () => void
}

/**
 * Tasks at one spot that never split into pins (FE-200): a bottom sheet on
 * mobile, a small card at the cluster on desktop. A row opens the task
 * straight away: unlike a standalone pin, it does not select the task first.
 */
export function TaskStackList({
  stack,
  tasks,
  isDesktop,
  onSelect,
  onClose,
}: TaskStackListProps) {
  const copy = useI11n(bag)
  const rows = stack
    ? stack.taskIds.flatMap((id) => tasks.find((task) => task.id === id) ?? [])
    : []
  const title = formatMessage(copy.stackTitle, { count: rows.length })

  const list = (
    <Stack as="ul" gap={1} m={0} p={0} listStyleType="none">
      {rows.map((task) => (
        <li key={task.id}>
          <chakra.button
            type="button"
            w="full"
            textAlign="left"
            px={3}
            py={2.5}
            borderRadius="md"
            cursor="pointer"
            _hover={{ bg: 'bg.subtle' }}
            css={{
              ...sdlTransitionWithPress('background-color'),
              ...sdlPressActiveCss(),
            }}
            onClick={() => {
              onClose()
              onSelect(task.id)
            }}
          >
            <Text fontWeight={500} color="text.default" lineClamp={1}>
              {task.title}
            </Text>
            <Text fontSize="sm" color="text.muted" lineClamp={1}>
              {[task.priceLabel, task.location].filter(Boolean).join(' · ')}
            </Text>
          </chakra.button>
        </li>
      ))}
    </Stack>
  )

  if (!isDesktop) {
    return (
      <Drawer
        open={rows.length > 0}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title={title}
        placement="bottom"
      >
        {/* The rows pad their own text 12px in: pull them out to the gutter so
            the labels line up with the title. */}
        <Box mx={-3}>{list}</Box>
      </Drawer>
    )
  }

  if (!stack || rows.length === 0) return null
  return (
    <StackCard
      key={`${stack.x},${stack.y}`}
      x={stack.x}
      y={stack.y}
      title={title}
      onClose={onClose}
    >
      {list}
    </StackCard>
  )
}

/** The card grows out of its cluster. Reduced motion: it fades. */
const cardArriveCss = {
  animation: `sdl-card-grow-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
  '@media (prefers-reduced-motion: reduce)': {
    animation: `fade-in ${sdlMotion.duration.base} linear`,
  },
}

/**
 * Desktop card on the side of the cluster with more room, never taller than
 * that room: a long list scrolls in it. Esc or an outside press closes it.
 */
function StackCard({
  x,
  y,
  title,
  onClose,
  children,
}: {
  x: number
  y: number
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.querySelector('button')?.focus()
  }, [])

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const half = CARD_W / 2 + CARD_EDGE_PX
  const left = Math.min(Math.max(x, half), window.innerWidth - half)
  // The page's header lies over the top of the window: above the cluster the
  // room starts where the page does.
  const pageTop =
    document.getElementById(MAIN_CONTENT_ID)?.getBoundingClientRect().top ?? 0
  const roomAbove = y - pageTop
  const roomBelow = window.innerHeight - y
  const above = roomAbove > roomBelow
  const room = Math.max(roomAbove, roomBelow) - CARD_GAP_PX - CARD_EDGE_PX

  return (
    <chakra.dialog
      ref={ref}
      open
      aria-label={title}
      position="fixed"
      left={`${left}px`}
      top={`${y}px`}
      right="auto"
      bottom="auto"
      m={0}
      color="text.default"
      transform={
        above
          ? `translate(-50%, calc(-100% - ${CARD_GAP_PX}px))`
          : `translate(-50%, ${CARD_GAP_PX}px)`
      }
      // The cluster, measured from the card's own box before `transform`
      // places it: the one point the entrance does not move.
      transformOrigin={`${x - left}px 0`}
      css={cardArriveCss}
      w={`${CARD_W}px`}
      maxH={`${Math.min(CARD_MAX_H, room)}px`}
      overflowY="auto"
      p={2}
      bg="bg.surface"
      borderRadius="xl"
      boxShadow="e3"
      zIndex="popover"
      // The search screen's wrapper takes no pointer events, so the map
      // under it stays live. This card must take them back, or a click on a
      // row lands on the map and closes the card (FE-411).
      pointerEvents="auto"
    >
      <Text px={3} pt={1} pb={2} fontSize="sm" fontWeight={500}>
        {title}
      </Text>
      {children}
    </chakra.dialog>
  )
}
