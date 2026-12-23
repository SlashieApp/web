'use client'

import type { BoxProps } from '@chakra-ui/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { formatMessage } from '@/i18n/loadPageI11n'

import { useStoryStage } from '../story/storyState'
import {
  CUSTOMER_STAGES,
  STEP_STAGES,
  type StepStage,
} from '../story/storySteps'
import { PhoneCrop, PhoneFrame } from './PhoneFrame'
import type { PhoneCopy, StoryCopy } from './phoneCopy'
import { ChatScreen } from './screens/ChatScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { ReviewScreen } from './screens/ReviewScreen'
import { SearchScreen } from './screens/SearchScreen'
import { WorkerQuoteScreen } from './screens/WorkerQuoteScreen'

type ScreenProps = {
  copy: PhoneCopy
  active: boolean
  intro?: boolean
  /** The cropped phone's layout: the screen's action and words in its top 274px. */
  compact?: boolean
}

/** The name of a phone showing `stage`: the demo, then the step it is on (as the section index names it). */
export function phoneLabel(
  copy: PhoneCopy,
  index: StoryCopy['index'],
  stage: StepStage,
): string {
  return formatMessage(copy.demoStepLabel, { step: index[stage] })
}

/** The phone screen of each step of the story. */
export function PhoneScreen({
  stage,
  ...props
}: ScreenProps & { stage: StepStage }) {
  switch (stage) {
    case 'chat':
      return <ChatScreen {...props} />
    case 'review':
      return <ReviewScreen {...props} />
    case 'workerFind':
      return <SearchScreen {...props} />
    case 'workerQuote':
      return <WorkerQuoteScreen {...props} />
    case 'workerProfile':
      return <ProfileScreen {...props} />
  }
}

const noopSubscribe = () => () => {}

/** False while rendering on the server and hydrating; true afterwards. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
}

/**
 * Whether a phone plays: it starts once a third of it is on screen and only
 * resets when it has left the screen entirely, so a half-visible phone never
 * sits empty.
 */
function usePlaysOnScreen() {
  const ref = useRef<HTMLElement>(null)
  const [plays, setPlays] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (!entry.isIntersecting) setPlays(false)
        else if (entry.intersectionRatio >= 0.33) setPlays(true)
      },
      { threshold: [0, 0.33] },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return { ref, plays }
}

/** Width of the pinned desktop phone: up to 300px, shorter on short screens. */
export const STICKY_PHONE_W = 'min(300px, calc((100vh - 150px) / 2.1))'

/**
 * Desktop: one phone that follows the scroll story, crossfading to each
 * step's screen. Before the story starts it is on the first step already, and
 * plays it as it comes on screen (FE-712: it opened on an unrelated map).
 * After the last step it stays there. Screens that arrive after first paint
 * play their intro. Its name follows the step it shows.
 */
export function StickyPhone({
  copy,
  index,
}: {
  copy: PhoneCopy
  index: StoryCopy['index']
}) {
  const stage = useStoryStage()
  const screen =
    STEP_STAGES.find((step) => step === stage) ??
    (stage === 'hero' ? CUSTOMER_STAGES[0] : 'workerProfile')
  const { ref, plays } = usePlaysOnScreen()
  const hydrated = useHydrated()
  const reduced = useReducedMotion()

  return (
    <PhoneFrame
      ref={ref}
      label={phoneLabel(copy, index, screen)}
      exampleTag={copy.exampleTag}
      nominalWidth={300}
      w={STICKY_PHONE_W}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={screen}
          style={{ position: 'absolute', inset: 0 }}
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -28 }}
          transition={{ duration: reduced ? 0 : 0.36, ease: [0.2, 0, 0, 1] }}
        >
          <PhoneScreen
            stage={screen}
            copy={copy}
            active={plays}
            intro={hydrated}
          />
        </motion.div>
      </AnimatePresence>
    </PhoneFrame>
  )
}

/**
 * Below `lg`: a phone per step, in the flow, cropped to its top in a well and
 * named by its step.
 */
export function StepPhone({
  stage,
  copy,
  label,
  ...boxProps
}: BoxProps & { stage: StepStage; copy: PhoneCopy; label: string }) {
  const { ref, plays } = usePlaysOnScreen()

  return (
    <PhoneCrop
      ref={ref}
      label={label}
      exampleTag={copy.exampleTag}
      {...boxProps}
    >
      <PhoneScreen
        stage={stage}
        copy={copy}
        active={plays}
        intro={false}
        compact
      />
    </PhoneCrop>
  )
}

/** A docked screen's slide: in from the side the cards come from. */
const DOCKED_SLIDE = {
  enter: (direction: number) => ({ opacity: 0, x: 28 * direction }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: -28 * direction }),
}

/**
 * Below `lg`, in the sideways story (`StoryRail`): one phone per act, docked
 * at the screen's foot, showing the step whose card is in place. Its screen
 * slides across with the cards (in from the right going forward, from the
 * left going back) and plays its intro as it arrives. It plays only while
 * `active` (the act is on screen). Named by the step it shows.
 */
export function DockedPhone({
  stage,
  direction,
  copy,
  label,
  active,
  ...boxProps
}: BoxProps & {
  stage: StepStage
  /** 1 when the last change went forward, -1 when it went back. */
  direction: 1 | -1
  copy: PhoneCopy
  label: string
  active: boolean
}) {
  const reduced = useReducedMotion()
  return (
    <PhoneCrop docked label={label} exampleTag={copy.exampleTag} {...boxProps}>
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={stage}
          custom={direction}
          variants={DOCKED_SLIDE}
          initial="enter"
          animate="center"
          exit="exit"
          style={{ position: 'absolute', inset: 0 }}
          transition={{ duration: reduced ? 0 : 0.36, ease: [0.2, 0, 0, 1] }}
        >
          <PhoneScreen stage={stage} copy={copy} active={active} compact />
        </motion.div>
      </AnimatePresence>
    </PhoneCrop>
  )
}
