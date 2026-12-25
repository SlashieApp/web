'use client'

import type { MouseEvent, ReactNode, RefObject } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

import {
  Box,
  type BoxProps,
  HStack,
  Stack,
  type SystemStyleObject,
  Text,
  VisuallyHidden,
  useBreakpointValue,
} from '@chakra-ui/react'
import { LuArrowLeft, LuArrowRight, LuX } from 'react-icons/lu'

import {
  PAGE_GUTTER_X,
  READABLE_COLUMN_MAX_W,
  STATUS_CARD_MAX_W,
} from '@/theme/pageContainer'
import {
  WHILE_TYPING_TIGHT,
  aboveHomeBar,
  keyboardInset,
} from '@/theme/safeArea'
import { formSpace, sdlMotion } from '@/theme/styles'

import { BrandWaveBands } from '../BrandWave'
import { Button } from '../Button/Button'
import { FormStack } from '../FormStack/FormStack'
import { IconButton } from '../IconButton/IconButton'
import { Link } from '../Link/Link'
import { Logo } from '../Logo/Logo'
import { PageContainer } from '../PageContainer'
import { ProgressBar } from '../ProgressBar'
import { Reveal } from '../Reveal'
import { useKeepFocusClearOfBar } from '../focusClearance'
import { STEP_FLOW_BAR_ATTR } from './stepFlowBar'
import {
  STEP_IN_FADE_MS,
  STEP_IN_MS,
  type StepDirection,
  stepDirectionBetween,
  stepInKeyframes,
} from './stepIn'

/**
 * SDL StepFlowLayout — the shared shell for multi-step flows (send a quote,
 * worker profile setup, task creation).
 *
 * Anatomy:
 * - Desktop (lg+): a page-column grid with a stepper rail, a raised step panel
 *   (scrollable heading + content, sticky action bar), and an optional
 *   context `aside` third column. A one-screen form has no steps to list
 *   (Send a quote, Leave a review; Ryan 22 Dec 2026): it puts what it is about
 *   in the rail, or leaves `stepper` out and is one centred card.
 * - Mobile: optional `mobileTop` context region, the `progress` bar, a
 *   scrollable body (heading + content on `bg.surface`), and the sticky
 *   action bar.
 *
 * The layout owns structure only — step state, validation, and navigation
 * stay in each flow's context/config. Compose the flow's own stepper and
 * progress data through the slots.
 *
 * Page layout (FE-493): the header sits in the page container, so Close and the
 * logo start on the logo line and the bar spans logo line to menu line at every
 * width (R1, R2). Below lg the flow is one column (R3): the step's heading,
 * fields and action bar are a readable column of 45rem, left-aligned on the
 * logo line ({@link StepFlowColumn}); the progress strip and the context
 * region above it are bands that span the container (R5). From lg the stepper
 * rail and the step panel fill the container (a rail + panel flow is not a
 * single column; Ryan confirmed on 5 Nov).
 *
 * Form spacing (FE-481, wiki Foundations-Form-Spacing): the step heading is the
 * title, then the description `formSpace.titleToSubtitle` (8) under it, and the
 * first field or block `headerToBody` (24) below that. The body is a
 * {@link FormStack}: a save error and every child are `fieldGap` (20) apart
 * (a flow with sections wraps them in `<FormStack gap="section">`, 32). The
 * action bar stays pinned so Continue is always reachable, but it has no
 * dividing line, and the body ends `bodyToAction` (20) above its buttons. The
 * Continue button is the form height (48).
 */

export type StepFlowHeaderProps = {
  /** The flow's name, e.g. "Post a task". */
  title: string
  /** Where Close goes (localised like every internal link). */
  exitHref: string
  /** Accessible name for Close. */
  closeLabel: string
  /** Runs before leaving; call `preventDefault()` to stay (e.g. unsaved changes). */
  onExit?: (event: MouseEvent<HTMLAnchorElement>) => void
  /**
   * `wave`: the bar is the brand wave (FE-673, Post a task): the ink surface
   * with the dark bands along its foot, a white logo and name, and Close as
   * a white circle.
   */
  tone?: 'wave'
}

/**
 * The wave in a bar one row tall: only the tops of the dark bands show, low
 * along its foot and rising to the right, so the white name never meets the
 * bright bands.
 */
const headerWaveCss: SystemStyleObject = {
  position: 'relative',
  overflow: 'hidden',
  isolation: 'isolate',
  '& [data-part=bands]': { zIndex: 0 },
  '& [data-part=bandGroup]': {
    top: 'auto',
    bottom: '-126px',
    height: '200px',
    left: '-10%',
    right: '-10%',
    transform: 'rotate(-2deg)',
  },
}

/**
 * The flow's top bar: Close, the logo and the flow's name. Phones drop the
 * logo so the name fits. Close is a link, so leaving keeps the locale and
 * works without JS.
 */
export function StepFlowHeader({
  title,
  exitHref,
  closeLabel,
  onExit,
  tone,
}: StepFlowHeaderProps) {
  const onWave = tone === 'wave'
  return (
    // A full-bleed bar with its row in the page container (R5). The wave
    // runs the bar's whole width, behind the row.
    <Box
      as="header"
      w="full"
      data-tone={tone}
      bg={onWave ? 'wave.ink' : 'bg.surface'}
      borderBottomWidth={onWave ? 0 : '1px'}
      borderColor="border.default"
      css={onWave ? headerWaveCss : undefined}
    >
      <PageContainer
        position="relative"
        zIndex={1}
        display="flex"
        alignItems="center"
        gap={{ base: 2, md: 4 }}
        minH={{ base: '56px', md: '64px' }}
      >
        <IconButton asChild aria-label={closeLabel} variant="outline">
          <Link href={exitHref} onClick={onExit}>
            <LuX size={20} aria-hidden />
          </Link>
        </IconButton>
        <Logo
          onDark={onWave}
          containerProps={{
            flexShrink: 0,
            display: { base: 'none', md: 'flex' },
          }}
        />
        <Text
          flex={1}
          minW={0}
          fontSize="md"
          fontWeight={500}
          color={onWave ? 'text.onBrand' : 'text.default'}
          textAlign={{ base: 'left', md: 'center' }}
          truncate
        >
          {title}
        </Text>
        <Box
          display={{ base: 'none', md: 'block' }}
          w="44px"
          flexShrink={0}
          aria-hidden
        />
      </PageContainer>
      {/* After the row in the page, behind it on screen (z-index). */}
      {onWave ? <BrandWaveBands /> : null}
    </Box>
  )
}

/**
 * Horizontal padding of a step. Below lg it is the page gutter, so a step
 * starts on the logo line (R3); from lg it is the inset inside the raised
 * panel.
 */
export const STEP_FLOW_PX = { base: PAGE_GUTTER_X, lg: 10 } as const

/**
 * The step's content width. Below lg a step flow is one column (R3): at most
 * `READABLE_COLUMN_MAX_W` (45rem, 720), LEFT-aligned on the logo line, never
 * centred. From lg the step sits in its panel and fills it.
 */
export function StepFlowColumn(props: BoxProps) {
  return (
    <Box
      w="full"
      minW={0}
      maxW={{ base: READABLE_COLUMN_MAX_W, lg: 'none' }}
      {...props}
    />
  )
}

export type StepFlowHeadingProps = {
  title: string
  description?: string
  /** Callback ref for the title, e.g. to focus it when the step changes. */
  headingRef?: (node: HTMLElement | null) => void
}

/**
 * Step title + supporting copy (`h1` of the flow screen). The description is
 * `titleToSubtitle` (8) under the title, and the first field is `headerToBody`
 * (24) below the block: the heading owns that 24, so put it in a plain
 * container, not a gapped stack.
 */
export function StepFlowHeading({
  title,
  description,
  headingRef,
}: StepFlowHeadingProps) {
  return (
    <Stack gap="form.titleToSubtitle" mb="form.headerToBody">
      <Text
        as="h1"
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        outline="none"
        fontSize="2xl-3xl"
        fontWeight={500}
        lineHeight="short"
        color="text.default"
        letterSpacing={{ base: '-0.02em', md: '-0.025em' }}
      >
        {title}
      </Text>
      {description ? (
        <Text fontSize="sm" color="text.muted" lineHeight="tall">
          {description}
        </Text>
      ) : null}
    </Stack>
  )
}

/** The main button while the form waits for its one answer: grey, dark words. */
const waitingButtonStyle = {
  bg: 'bg.subtle',
  color: 'text.default',
  _hover: { bg: 'border.default' },
} as const

/** The padding of the centred one-screen card: the status card's own (R6). */
const STEP_FLOW_CARD_PADDING = 8

export type StepFlowActionsProps = {
  showBack?: boolean
  /** Back's accessible name: the button shows only the arrow. */
  backLabel?: string
  continueLabel?: string
  continueLoading?: boolean
  /**
   * What the busy Continue is doing, such as "Uploading photo 2 of 3": shown
   * beside the spinner and read out politely as it changes. Without it the
   * button only spins.
   */
  continueLoadingText?: string
  /** Final submit action: drops the trailing arrow. */
  isFinal?: boolean
  /**
   * The one thing the form needs is still missing (no stars picked): the
   * button waits in grey and turns green once it can go. It still answers a
   * press, so the form can say what is missing.
   */
  continueWaiting?: boolean
  /**
   * Why the last press failed, right above the button that was pressed. It
   * slides open and is read out at once. Any node: a line, or a line and the
   * link that puts it right.
   */
  error?: ReactNode
  onBack?: () => void
  onContinue?: () => void
  sticky?: boolean
  /** The bar of the centred card: the button takes the card's width at every size. */
  card?: boolean
  /** The bar's side padding, when what it sits in is not inset by {@link STEP_FLOW_PX}. */
  px?: BoxProps['px']
}

/**
 * Back / Continue bar. Sticky on mobile; static inside the desktop panel. The
 * buttons sit in the step's column (`StepFlowColumn`, R3), so below lg Continue
 * ends where the fields do; the bar itself still runs edge to edge.
 * Back is the arrow alone (44px), named by `backLabel`. Continue is the form
 * height (48).
 *
 * The bar has no dividing line and no padding above the buttons: the body above
 * it ends `bodyToAction` (20) from them (its own bottom padding), so the last
 * field is 20 above Continue at rest. Pinned (`sticky`), it can cover the foot
 * of a page that scrolls under it, so `globals.css` pads `<html>`'s scroll
 * (`STEP_FLOW_BAR_SCROLL_PADDING`): a field or chip that takes keyboard focus
 * stops 20 above it, not behind it. A tall field that is only partly under the
 * bar when it takes focus (the Description, the keyboard up) is scrolled clear
 * too: the padding alone does not move a partly visible control
 * (`useKeepFocusClearOfBar`).
 *
 * A failed send is said here too (`error`), above the button that was pressed:
 * on a one-screen form the top of the body can be a screen away.
 */
export function StepFlowActions({
  showBack = false,
  backLabel = 'Back',
  continueLabel = 'Continue',
  continueLoading = false,
  continueLoadingText,
  isFinal = false,
  continueWaiting = false,
  error,
  onBack,
  onContinue,
  sticky = false,
  card = false,
  px = card ? STEP_FLOW_CARD_PADDING : STEP_FLOW_PX,
}: StepFlowActionsProps) {
  const barRef = useRef<HTMLDivElement>(null)
  // Only a pinned bar covers anything: a static one sits after the content.
  useKeepFocusClearOfBar(barRef, sticky)
  return (
    <Box
      ref={barRef}
      // A pinned bar tells `globals.css` to keep focused controls above it.
      {...(sticky ? { [STEP_FLOW_BAR_ATTR]: '' } : {})}
      bg="bg.surface"
      px={px}
      pt={0}
      position={sticky ? 'sticky' : 'static'}
      // Above an iPhone's keyboard; at the end of the form when the keyboard
      // leaves room for the field alone.
      bottom={keyboardInset}
      css={{ [WHILE_TYPING_TIGHT]: { position: 'static' } }}
      zIndex={2}
      flexShrink={0}
      // What scrolls under the pinned bar fades out above the buttons, in
      // the 20 the last field keeps from them; it is not cut off at an edge.
      _before={
        sticky
          ? {
              content: '""',
              position: 'absolute',
              insetX: 0,
              bottom: '100%',
              h: `${formSpace.bodyToAction}px`,
              backgroundImage:
                'linear-gradient(to top, {colors.bg.surface}, rgba(255, 255, 255, 0))',
              pointerEvents: 'none',
            }
          : undefined
      }
      pb={card ? STEP_FLOW_CARD_PADDING : aboveHomeBar('{spacing.4}')}
    >
      <StepFlowColumn>
        <Reveal
          open={Boolean(error)}
          spaceAbove="form.alternativesGap"
          spaceBelow="form.alternativesGap"
        >
          <Box
            role="alert"
            fontSize="sm"
            lineHeight="20px"
            color="status.danger.fg"
          >
            {error}
          </Box>
        </Reveal>
        <HStack justify="space-between" gap={3} w="full" align="center">
          {showBack ? (
            <IconButton
              type="button"
              aria-label={backLabel}
              variant="outline"
              color="text.link"
              flexShrink={0}
              onClick={onBack}
            >
              <LuArrowLeft size={20} aria-hidden />
            </IconButton>
          ) : card ? null : (
            // Desktop only: holds Back's place (a zero-width spacer would
            // still take the 12px gap).
            <Box
              flexShrink={0}
              w="44px"
              display={{ base: 'none', lg: 'block' }}
            />
          )}
          <Button
            type="button"
            variant="primary"
            size="form"
            onClick={onContinue}
            loading={continueLoading}
            loadingText={continueLoadingText}
            // A busy label such as "正在上載第 2 張相片（共 3 張）" may take two
            // lines on a narrow phone rather than spill out of the button.
            whiteSpace="normal"
            h="auto"
            // minW 0, not full: flex fills the row without overflowing it.
            minW={card ? 0 : { base: 0, lg: 'auto' }}
            flex={card ? 1 : { base: 1, lg: 'none' }}
            ml="auto"
            px={6}
            {...(continueWaiting ? waitingButtonStyle : null)}
          >
            <HStack gap={2}>
              <span>{continueLabel}</span>
              {isFinal ? null : <LuArrowRight size={18} aria-hidden />}
            </HStack>
          </Button>
        </HStack>
      </StepFlowColumn>
      {/* Always in the page, so each new step is announced (politely, once). */}
      <VisuallyHidden aria-live="polite" aria-atomic="true">
        {continueLoading ? continueLoadingText : null}
      </VisuallyHidden>
    </Box>
  )
}

export type StepFlowProgressProps = {
  /** 0–100. */
  value: number
  /** Visible caption, e.g. "Step 2 of 5 · Price". */
  label: string
  /** Accessible name for the track. */
  trackLabel: string
}

/** Mobile progress strip under the header/context region. */
export function StepFlowProgress({
  value,
  label,
  trackLabel,
}: StepFlowProgressProps) {
  return (
    <Box
      w="full"
      px={STEP_FLOW_PX}
      py={3}
      bg="bg.surface"
      borderBottomWidth="1px"
      borderColor="border.default"
    >
      <StepFlowColumn>
        <ProgressBar value={value} label={label} trackLabel={trackLabel} />
      </StepFlowColumn>
    </Box>
  )
}

type StepFlowBodyProps = {
  /** A save or submit error: the first field group, above the children. */
  errorText?: string | null
  children: ReactNode
}

/**
 * Save is pinned and the form may be long: why it failed comes into view. Not
 * when a wrong field has just been given the focus, which says it there.
 */
function bringIntoView(line: HTMLElement | null) {
  if (document.activeElement?.closest('[aria-invalid="true"]')) return
  line?.scrollIntoView({ block: 'nearest' })
}

/**
 * The step's fields: a save error, then each child, `fieldGap` (20) apart. A
 * flow with sections passes one `<FormStack gap="section">` as its child.
 */
export function StepFlowBody({ errorText, children }: StepFlowBodyProps) {
  return (
    <FormStack>
      {errorText ? (
        <Text
          ref={bringIntoView}
          color="status.danger.fg"
          fontSize="sm"
          role="alert"
          scrollMarginTop={formSpace.fieldGap}
        >
          {errorText}
        </Text>
      ) : null}
      {children}
    </FormStack>
  )
}

/**
 * A step arriving from the side you are heading to (Post a task motion; Ryan
 * 22 Nov): when `stepIndex` changes, the step's title and fields slide in
 * 16px from the right going on, from the left going back, over 200ms, with
 * no exit. Nothing moves on arrival. Reduced motion fades instead.
 *
 * The step is animated in place, not remounted: a flow's fields are often one
 * component that keeps its own state across steps.
 */
function useStepIn(stepIndex: number | undefined): {
  stepRef: RefObject<HTMLDivElement | null>
  direction: StepDirection | null
} {
  const stepRef = useRef<HTMLDivElement | null>(null)
  const last = useRef(stepIndex)
  const [direction, setDirection] = useState<StepDirection | null>(null)

  useLayoutEffect(() => {
    const before = last.current
    last.current = stepIndex
    const next = stepDirectionBetween(before, stepIndex)
    if (!next) return
    setDirection(next)
    const node = stepRef.current
    if (!node || typeof node.animate !== 'function') return
    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    node.animate(stepInKeyframes(next, reduced), {
      duration: reduced ? STEP_IN_FADE_MS : STEP_IN_MS,
      easing: sdlMotion.easing.decelerate,
    })
  }, [stepIndex])

  return { stepRef, direction }
}

type StepFlowPanelProps = {
  title: string
  description?: string
  headingRef?: StepFlowHeadingProps['headingRef']
  errorText?: string | null
  actions: Omit<StepFlowActionsProps, 'sticky' | 'card' | 'px'>
  stepRef?: RefObject<HTMLDivElement | null>
  stepDirection?: StepDirection | null
  /** The panel is the centred card of a one-screen form. */
  card?: boolean
  children: ReactNode
}

/** Desktop step panel internals: scrollable heading + content, action bar. */
function StepFlowPanel({
  title,
  description,
  headingRef,
  errorText,
  actions,
  stepRef,
  stepDirection,
  card = false,
  children,
}: StepFlowPanelProps) {
  return (
    <Stack gap={0} w="full" h="full" minH={0}>
      <Box
        flex={1}
        minH={0}
        overflowY="auto"
        px={card ? STEP_FLOW_CARD_PADDING : STEP_FLOW_PX}
        pt={{ base: 5, md: 8 }}
        pb="form.bodyToAction"
        // A step sliding in never widens the panel.
        overflowX="clip"
      >
        <Box ref={stepRef} data-step-in={stepDirection ?? undefined}>
          <StepFlowHeading
            title={title}
            description={description}
            headingRef={headingRef}
          />
          <StepFlowBody errorText={errorText}>{children}</StepFlowBody>
        </Box>
      </Box>
      <StepFlowActions {...actions} sticky card={card} />
    </Stack>
  )
}

export type StepFlowLayoutProps = {
  /** Full-width strip above everything (e.g. email-verification banner). */
  banner?: ReactNode
  /** Flow header (e.g. exit + logo bar). Rendered on all breakpoints. */
  header?: ReactNode
  /**
   * Desktop rail content (lg+): the stepper, or on a one-screen form what it
   * is about (the task a quote is for). Left out, the form is one centred card
   * (`STATUS_CARD_MAX_W`), for a form too small to fill a panel.
   */
  stepper?: ReactNode
  /** Optional desktop context column (rendered right of the panel). */
  aside?: ReactNode
  /** Mobile-only region above the progress bar (e.g. task summary). */
  mobileTop?: ReactNode
  /** Mobile progress strip (compose with {@link StepFlowProgress}). */
  progress?: ReactNode
  /** Active step heading. */
  title: string
  description?: string
  /** Callback ref for the step title (focus it when the step changes). */
  headingRef?: StepFlowHeadingProps['headingRef']
  /** Save/submit error shown above the step content. */
  errorText?: string | null
  actions: Omit<StepFlowActionsProps, 'sticky' | 'card' | 'px'>
  /**
   * The step's place in the flow (0, 1, 2...). When it changes, the step
   * slides in from the side you are heading to (`useStepIn`). Leave it out
   * for a one-screen flow.
   */
  stepIndex?: number
  children: ReactNode
}

export function StepFlowLayout({
  banner,
  header,
  stepper,
  aside,
  mobileTop,
  progress,
  title,
  description,
  headingRef,
  errorText,
  actions,
  stepIndex,
  children,
}: StepFlowLayoutProps) {
  const { stepRef, direction } = useStepIn(stepIndex)
  // JS breakpoint (not CSS hiding) so form state inside `children` is mounted
  // exactly once: the phone and desktop bodies would otherwise both mount it.
  const showDesktopLayout =
    useBreakpointValue({ base: false, lg: true }, { fallback: 'base' }) ?? false

  return (
    <Stack gap={0} flex={1} minH="screen" bg="bg.canvas">
      {banner}
      {header}

      {!showDesktopLayout ? (
        <Stack flex={1} minH={0} gap={0}>
          {mobileTop}
          {progress}
          <Box
            as="main"
            flex={1}
            minH={0}
            overflowY="auto"
            // A step sliding in never scrolls the page sideways.
            overflowX="clip"
            bg="bg.surface"
          >
            <Box px={STEP_FLOW_PX} pt={5} pb="form.bodyToAction">
              <StepFlowColumn>
                <Box ref={stepRef} data-step-in={direction ?? undefined}>
                  <StepFlowHeading
                    title={title}
                    description={description}
                    headingRef={headingRef}
                  />
                  <StepFlowBody errorText={errorText}>{children}</StepFlowBody>
                </Box>
              </StepFlowColumn>
            </Box>
          </Box>
          <StepFlowActions {...actions} sticky />
        </Stack>
      ) : stepper == null ? (
        <Box as="main" flex={1} minH={0}>
          <PageContainer display="flex" justifyContent="center" py={12}>
            {/* From the top, not the middle: a field that slides open grows
                the card down, and the heading stays where it was. */}
            <Box
              data-step-flow-card=""
              w="full"
              maxW={STATUS_CARD_MAX_W}
              h="fit-content"
              bg="bg.surface"
              borderRadius="xl"
              boxShadow="e3"
              overflow="clip"
            >
              <StepFlowPanel
                title={title}
                description={description}
                headingRef={headingRef}
                errorText={errorText}
                actions={actions}
                stepRef={stepRef}
                stepDirection={direction}
                card
              >
                {children}
              </StepFlowPanel>
            </Box>
          </PageContainer>
        </Box>
      ) : (
        // `clip`, not `hidden`: a hidden box is a scroller of its own, and the
        // action bar would pin to its foot, a page below a long form.
        <Box as="main" flex={1} minH={0} overflow="clip">
          <PageContainer
            display="grid"
            gridTemplateColumns={
              aside
                ? 'minmax(240px, 280px) minmax(0, 1fr) minmax(280px, 340px)'
                : 'minmax(280px, 320px) minmax(0, 1fr)'
            }
            gap={aside ? 6 : 8}
            h="full"
            py={8}
          >
            <Box pt={2} px={2} overflowY="auto" minH={0}>
              {stepper}
            </Box>
            <Box
              bg="bg.surface"
              borderRadius="2xl"
              boxShadow="e2"
              borderWidth="1px"
              borderColor="border.default"
              minH="640px"
              h="full"
              display="flex"
              flexDirection="column"
              overflow="clip"
              minW={0}
            >
              <StepFlowPanel
                title={title}
                description={description}
                headingRef={headingRef}
                errorText={errorText}
                actions={actions}
                stepRef={stepRef}
                stepDirection={direction}
              >
                {children}
              </StepFlowPanel>
            </Box>
            {aside ? (
              <Box minH={0} minW={0} h="full">
                {aside}
              </Box>
            ) : null}
          </PageContainer>
        </Box>
      )}
    </Stack>
  )
}
