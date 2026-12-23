'use client'

import { Box, Grid, HStack, Heading, List, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { LuHardHat, LuPointer, LuUser } from 'react-icons/lu'

import {
  SECTION_PY,
  STEP_NUMBER_COLUMNS,
  SectionHead,
  StepNumber,
} from '@/app/(marketing)/components/layout/MarketingFrame'
import { formatMessage } from '@/i18n/loadPageI11n'
import { PageContainer } from '@/ui/PageContainer'

import { Reveal } from '../Reveal'
import {
  STICKY_PHONE_W,
  StepPhone,
  StickyPhone,
  phoneLabel,
} from '../phone/PhoneDemo'
import { PHONE_ASPECT } from '../phone/PhoneFrame'
import type { PhoneCopy, StoryCopy } from '../phone/phoneCopy'
import { StoryIndex } from './StoryIndex'
import { StoryRail, useStoryRail } from './StoryRail'
import { StoryStageMarker } from './StoryTracker'
import {
  STORY_HEADER_H,
  STORY_STEP_MIN_H,
  STORY_STEP_PB,
  STORY_STEP_SCROLL_MARGIN,
} from './storyLayout'
import {
  CUSTOMER_FIRST_NUMBER,
  CUSTOMER_STAGES,
  type CustomerStage,
  type StepStage,
  WORKER_STAGES,
  type WorkerStage,
  buildIndexGroups,
  stepDomId,
} from './storySteps'

const PHONE_H = `calc(${STICKY_PHONE_W} * ${PHONE_ASPECT})`

/**
 * From `lg`, the room under the last step. The pinned phone is centred in the
 * viewport and cannot leave its column, so the column runs on until the last
 * row is centred too: the phone is whole where a link lands that row, not
 * pushed up under the header.
 */
const STORY_END_ROOM = `calc((${PHONE_H} - ${STORY_STEP_MIN_H}) / 2)`

type StepCopy = { title: string; body: string }

/**
 * One step as a hairline row: its number (`StepNumber`), the title at 18/500
 * and the body at 14 in `text.muted`.
 *
 * The row is the step's story stage: the tracker marks it active when it
 * crosses the middle of the viewport, and the phone and the section index
 * follow. The text sits at the top of the row, so it arrives
 * just under that line as the phone changes. From `lg` the row is tall enough
 * for the phone to stay on the step's screen while the text is read (and for a
 * fast scroll not to skip it, since the tracker watches a single line); below
 * `lg` it carries its own inline phone, cropped to its top in a well as wide
 * as the text. 72px under every row keeps its last line clear of the next.
 */
function StepRow({
  stage,
  number,
  step,
  phone,
  phoneName,
  hint,
}: {
  stage: StepStage
  number: number
  step: StepCopy
  phone: PhoneCopy
  /** The inline phone's accessible name: the demo and this step. */
  phoneName: string
  hint?: string
}) {
  return (
    <StoryStageMarker
      as="li"
      stage={stage}
      id={stepDomId(stage)}
      listStyleType="none"
      scrollMarginTop={STORY_STEP_SCROLL_MARGIN}
      minH={{ lg: STORY_STEP_MIN_H }}
      pt={{ base: 8, lg: 10 }}
      pb={STORY_STEP_PB}
      borderTopWidth="1px"
      borderColor="border.default"
      // The list's last row closes it with a hairline.
      css={{ '&:last-of-type': { borderBottomWidth: '1px' } }}
    >
      <Reveal>
        <Grid
          templateColumns={STEP_NUMBER_COLUMNS}
          alignItems="baseline"
          maxW="38rem"
        >
          <StepNumber value={number} />
          <Stack gap={1.5}>
            <Heading as="h3" textStyle="heading-sm" color="text.default">
              {step.title}
            </Heading>
            <Text textStyle="text-sm" color="text.muted">
              {step.body}
            </Text>
            {hint ? (
              <HStack gap={2} mt={2} textStyle="text-sm" fontWeight={500}>
                <Box as="span" display="inline-flex" color="accent.active">
                  <LuPointer size={16} aria-hidden />
                </Box>
                <Text color="text.muted">{hint}</Text>
              </HStack>
            ) : null}
          </Stack>
        </Grid>
      </Reveal>
      <StepPhone
        stage={stage}
        copy={phone}
        label={phoneName}
        display={{ base: 'flex', lg: 'none' }}
        mt={6}
        maxW="38rem"
      />
    </StoryStageMarker>
  )
}

/**
 * An act: its head (the eyebrow with a small green icon, then the heading)
 * over its steps as hairline rows. The head belongs to the act's first step, so
 * the phone and the index move to the act as soon as its head is mid-screen.
 *
 * On a phone (below `md`, unless the visitor asks for reduced motion) the act
 * plays sideways instead: `StoryRail`, its steps as cards that ride across while the
 * act is pinned, over a phone docked at the screen's foot.
 */
function Act({
  icon,
  eyebrow,
  heading,
  steps,
  firstNumber = 1,
  phone,
  index,
  hint,
  spaced = false,
}: {
  icon: IconType
  eyebrow: string
  heading: string
  steps: { stage: StepStage; copy: StepCopy }[]
  /** The first step's number: the customer act carries on from the cells. */
  firstNumber?: number
  phone: PhoneCopy
  /** The section index's labels, which name each step's phone. */
  index: StoryCopy['index']
  hint?: string
  /** Leave a section's worth of space above (the second act). */
  spaced?: boolean
}) {
  const rail = useStoryRail()
  const [first] = steps
  const headingId = `${first?.stage}-heading`
  if (rail) {
    return (
      <StoryRail
        icon={icon}
        eyebrow={eyebrow}
        heading={heading}
        steps={steps}
        firstNumber={firstNumber}
        phone={phone}
        index={index}
        hint={hint}
        spaced={spaced}
      />
    )
  }
  return (
    <Box
      as="section"
      aria-labelledby={headingId}
      mt={spaced ? { base: 14, md: 20, lg: 24 } : 0}
    >
      {first ? (
        <StoryStageMarker stage={first.stage} pb={{ base: 6, lg: 8 }}>
          <Reveal>
            <SectionHead
              icon={icon}
              eyebrow={eyebrow}
              heading={heading}
              headingId={headingId}
            />
          </Reveal>
        </StoryStageMarker>
      ) : null}
      {/* `list-style: none` drops the list in Safari with VoiceOver (the steps'
          count and order): `List.Root` states the role again. */}
      <List.Root
        as="ol"
        m={0}
        p={0}
        mt={{ base: 8, lg: 12 }}
        listStyleType="none"
      >
        {steps.map(({ stage, copy }, position) => (
          <StepRow
            key={stage}
            stage={stage}
            number={firstNumber + position}
            step={copy}
            phone={phone}
            phoneName={phoneLabel(phone, index, stage)}
            hint={position === 0 ? hint : undefined}
          />
        ))}
      </List.Root>
    </Box>
  )
}

const customerSteps = (steps: StoryCopy['customer']['steps']) =>
  CUSTOMER_STAGES.map((stage: CustomerStage) => ({
    stage,
    copy: steps[stage],
  }))

const workerSteps = (steps: StoryCopy['worker']['steps']) =>
  WORKER_STAGES.map((stage: WorkerStage) => ({ stage, copy: steps[stage] }))

/**
 * The scroll story (tone refresh, train 2, item 4): the hero, then how it
 * works. That opens with the `showcase` (the bento, with its own section
 * rules: the customer's first three steps) and goes on with the acts: the
 * customer's last two steps, then the worker's three. Each step is told once
 * (FE-712), and the numbers run on from the cells to the customer act.
 *
 * The acts are three columns from `lg`: the section index (sticky, left),
 * the steps (middle) and the demo phone, pinned in the right column from the
 * first step to the last (`STORY_END_ROOM` keeps it there for the last one).
 * Below `lg` it is one column: the index is a row that sticks under the header
 * and each step carries its own inline phone. On a phone (below `md`) each act
 * plays sideways over one docked phone instead (`StoryRail`), except with
 * reduced motion and before hydration.
 *
 * The phone is plain CSS `position: sticky` in the right column, so the
 * server HTML already has it in place and reduced motion changes nothing.
 */
export function LandingStory({
  hero,
  showcase,
  story,
  phone,
}: {
  hero: ReactNode
  showcase?: ReactNode
  story: StoryCopy
  phone: PhoneCopy
}) {
  const { customer, worker } = story
  return (
    <Box position="relative">
      <StoryStageMarker stage="hero">{hero}</StoryStageMarker>
      <Box
        id="how-it-works"
        data-how-it-works=""
        // The footer's How it works lands on step 01, under the sticky header.
        scrollMarginTop={STORY_HEADER_H}
      >
        {showcase}
        {/* Below lg the index is a bar: it sits right under the section's
            rule, as it does under the header once it sticks. */}
        <PageContainer
          pt={{ base: 0, lg: SECTION_PY.lg, xl: SECTION_PY.xl }}
          pb={SECTION_PY}
        >
          {/* From lg two halves: the steps (with the index) on the left,
              the phone on the right. */}
          <Grid
            templateColumns={{
              lg: 'minmax(0, 1fr) 22rem',
              xl: 'repeat(2, minmax(0, 1fr))',
            }}
            columnGap={{ lg: 12, xl: 16 }}
          >
            {/* A block below lg, so the index can stick along both acts; a
                grid from lg, where it is one tall row the index sticks in. */}
            <Grid
              display={{ base: 'block', lg: 'grid' }}
              templateColumns={{
                lg: '9rem minmax(0, 1fr)',
                xl: '10rem minmax(0, 1fr)',
              }}
              columnGap={8}
              minW={0}
            >
              <StoryIndex
                label={story.index.label}
                groups={buildIndexGroups(story.index)}
              />
              {/* Below lg the index is a row right above the first head: give
                  the head the room every other head has. */}
              <Box minW={0} pt={{ base: 8, lg: 0 }} pb={{ lg: STORY_END_ROOM }}>
                <Act
                  icon={LuUser}
                  eyebrow={customer.eyebrow}
                  heading={customer.heading}
                  // The hint names the demo's own button, on the first step.
                  hint={formatMessage(story.tapHint, {
                    button: phone.chat.send,
                  })}
                  phone={phone}
                  index={story.index}
                  steps={customerSteps(customer.steps)}
                  firstNumber={CUSTOMER_FIRST_NUMBER}
                />
                <Act
                  icon={LuHardHat}
                  eyebrow={worker.eyebrow}
                  heading={worker.heading}
                  phone={phone}
                  index={story.index}
                  steps={workerSteps(worker.steps)}
                  spaced
                />
              </Box>
            </Grid>
            <Box data-phone-column="" display={{ base: 'none', lg: 'block' }}>
              <Box
                position="sticky"
                top={`calc(50vh - ${PHONE_H} / 2)`}
                display="flex"
                justifyContent="center"
                h={PHONE_H}
              >
                <StickyPhone copy={phone} index={story.index} />
              </Box>
            </Box>
          </Grid>
        </PageContainer>
      </Box>
    </Box>
  )
}
