'use client'

import { Box, Stack, type SystemStyleObject } from '@chakra-ui/react'
import { type FocusEvent, type ReactNode, type Ref, useState } from 'react'

import { marketplaceMapMotion } from '@/app/(task)/helpers/marketplaceMap/motion'
import { TASK_DETAIL_DESKTOP_MAP_SPACER } from '@/app/(task)/tasks/[slug]/helpers/taskDetailLayout'
import { COOKIE_BANNER_HEIGHT_VAR } from '@/app/cookieBannerLayout'
import { COMPACT_MQ } from '@/theme/breakpoints'
import { SCREEN_ABOVE_KEYBOARD } from '@/theme/safeArea'
import { sdlMotion } from '@/theme/styles'
import { isTextField } from '@/utils/watchKeyboard'
import {
  PageContainer,
  STEP_FLOW_PX,
  StepFlowActions,
  type StepFlowActionsProps,
  StepFlowBody,
  StepFlowColumn,
  StepFlowHeading,
  focusBoxOf,
} from '@ui'

import type { CreateTaskMapMode } from '../../../views'
import { SHEET_OVER_MAP_PX } from '../map/CreateTaskLocationMap'

/**
 * Room the sticky Continue bar takes at the bottom of the screen, so a field
 * the browser scrolls into view stops above the bar instead of under it.
 */
const fieldsClearStickyBarCss = {
  '& input, & textarea, & select': { scrollMarginBottom: '112px' },
} as SystemStyleObject

/**
 * Some Android browsers (Arc, in-app browsers) shrink the window for the
 * keyboard, and the sticky Continue bar rises with it over the focused
 * field. While a field has focus, bring it to the middle of the screen
 * whenever the window or the visual viewport resizes (FE-352).
 */
function keepFocusedFieldInView(event: FocusEvent<HTMLDivElement>) {
  const field = event.target
  if (!isTextField(field)) return
  const reveal = () => focusBoxOf(field).scrollIntoView({ block: 'center' })
  const viewport = window.visualViewport
  window.addEventListener('resize', reveal)
  viewport?.addEventListener('resize', reveal)
  field.addEventListener(
    'blur',
    () => {
      window.removeEventListener('resize', reveal)
      viewport?.removeEventListener('resize', reveal)
    },
    { once: true },
  )
}

/**
 * Phones and tablets: the map on the location step, above the form. The pin,
 * the search bar and what workers will see fit in it, and the exact address
 * starts on the same screen. `svh`, so it never resizes while the browser's
 * bars come and go. The box keeps this size in every step: later ones only
 * hide it.
 */
const COMPACT_MAP_H = 'clamp(160px, 40svh, 420px)'

/** Desktop location card (matches the `/search` list column feel). */
const DESKTOP_LOCATION_CARD_W = '420px'

/** Desktop location card: its text inset, which its Continue shares. */
const DESKTOP_LOCATION_CARD_PX = 6

/** Under the floating search bar on desktop: 12 above it, its 48, 12 below. */
const BELOW_DESKTOP_SEARCH = '72px'

/** Card/panel rises in on stage change. Reduced motion: crossfade only. */
const stageEnterCss = {
  opacity: 1,
  transform: 'translateY(0)',
  transitionProperty: 'opacity, transform',
  transitionDuration: sdlMotion.duration.slow,
  transitionTimingFunction: sdlMotion.easing.standard,
  transitionDelay: sdlMotion.duration.moderate,
  '@starting-style': {
    opacity: 0,
    transform: 'translateY(1.25rem)',
  },
  '@media (prefers-reduced-motion: reduce)': {
    transitionProperty: 'opacity',
    transitionDelay: '0ms',
    transform: 'none',
    '@starting-style': { opacity: 0, transform: 'none' },
  },
} as SystemStyleObject

/** Phones and tablets: the map above the form, below `lg`. */
const COMPACT = `@media screen and ${COMPACT_MQ}`

/** The same screens, when the device allows motion. */
const COMPACT_MOTION = `${COMPACT} and (prefers-reduced-motion: no-preference)`

/**
 * A step arriving from the side you are heading to (Ryan 22 Nov): Continue
 * brings the next one in from the right, Back from the left. Quiet and short
 * (it happens four times a task): 16px, 200ms, no exit. Reduced motion fades.
 */
export type StepDirection = 'forward' | 'back'

const stepInCss = (direction: StepDirection) =>
  ({
    animationName: direction === 'forward' ? 'step-in-forward' : 'step-in-back',
    animationDuration: sdlMotion.duration.moderate,
    animationTimingFunction: sdlMotion.easing.decelerate,
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': {
      animationName: 'step-in-fade',
      animationDuration: sdlMotion.duration.base,
    },
  }) as SystemStyleObject

/** Leaving the map on phones: the form slides up from the bottom over it (FE-355). */
const formRisesCss = {
  [COMPACT_MOTION]: {
    animationName: 'slide-from-bottom-full',
    animationDuration: sdlMotion.duration.slow,
    animationTimingFunction: sdlMotion.easing.standard,
  },
} as SystemStyleObject

/** That slide is the change's one motion there: the stage does not fade in too. */
const stageHoldsStillCss = {
  [COMPACT_MOTION]: { transitionProperty: 'none' },
} as SystemStyleObject

/**
 * Phones, full-screen form: the map behind it hides once the form has slid
 * over it, or at once (reduced motion, a saved draft opening on a later
 * step), so it never shows through while the form fades in.
 */
const mapCoveredCss = {
  [COMPACT]: { visibility: 'hidden' },
  [COMPACT_MOTION]: {
    transitionProperty: 'visibility',
    transitionDuration: '0s',
    transitionDelay: sdlMotion.duration.slow,
  },
} as SystemStyleObject

export type CreateTaskMapLayoutProps = {
  /** Full-width strip above everything (e.g. email-verification banner). */
  banner?: ReactNode
  header?: ReactNode
  /** Phone/tablet progress strip. */
  progress?: ReactNode
  /** Desktop stepper rail (later steps). */
  stepper: ReactNode
  /** The one location map. Rendered once so it never remounts. */
  map: ReactNode
  /**
   * `full`: the location step, with the map above the form (desktop: the
   * whole stage behind the card). `desktopBand`: a band above the form on
   * desktop only; below `lg` the form takes the whole screen (FE-355).
   */
  mapMode: CreateTaskMapMode
  /** Over desktop's band: the area, with a way back to the map. */
  bandOverlay?: ReactNode
  title: string
  description?: string
  errorText?: string | null
  actions: Omit<StepFlowActionsProps, 'sticky' | 'card' | 'px'>
  /** Step heading wrapper; the page focuses it after a step change. */
  headingRef?: Ref<HTMLDivElement>
  /**
   * The step shown, and which way it was reached: a new key replaces the
   * step's title and fields, which slide in from that side. Null on arrival
   * (a fresh page, a restored draft): nothing moves.
   */
  stepKey?: string
  stepDirection?: StepDirection | null
  children: ReactNode
}

/**
 * Create-task shell. One Mapbox canvas is the same instance in every step, so
 * the camera never jumps.
 *
 * The location step asks for the pin and the exact address on one screen. On
 * phones and tablets the map is the top of the page and the form is a sheet
 * over its foot: a finger on the map moves the map, a finger on the sheet
 * scrolls the page, map and all, with Continue pinned under it. On desktop
 * the map fills the stage, and the form is a card on the logo line under the
 * search bar: it is never taller than the window, so a long form scrolls
 * inside it and Continue stays at its foot.
 *
 * From the next step on, phones and tablets give the form the whole screen
 * (FE-355): the header and progress strip, the step heading, the fields and
 * the sticky Back and Continue. Leaving the map, the form slides up from the
 * bottom over it; Back brings the map and its sheet in again. Between the
 * later steps only the content changes. Reduced motion: no slide. Desktop
 * shrinks the map to the task-detail band above the stepper and the form.
 *
 * Form spacing (FE-481): every step follows the step-flow rules of
 * `StepFlowLayout`: title 8 description, 24 to the first field, fields 20
 * apart, the body ends 20 above Continue, no line above the bar.
 */
export function CreateTaskMapLayout({
  banner,
  header,
  progress,
  stepper,
  map,
  mapMode,
  bandOverlay,
  title,
  description,
  errorText,
  actions,
  headingRef,
  stepKey,
  stepDirection = null,
  children,
}: CreateTaskMapLayoutProps) {
  // Where the map was on the step before this one: the form rises over it only
  // on the step that leaves the location step, not on the ones after that, and
  // not when a saved draft opens on a later step.
  const [shown, setShown] = useState({
    step: stepKey,
    map: mapMode,
    mapBefore: mapMode,
  })
  if (shown.step !== stepKey || shown.map !== mapMode) {
    setShown({ step: stepKey, map: mapMode, mapBefore: shown.map })
  }
  const mapFull = mapMode === 'full'
  const formRises = !mapFull && shown.mapBefore === 'full'
  // The whole form arriving is that change's motion: the step inside it
  // doesn't slide as well.
  const stepSlides = Boolean(stepDirection) && !formRises

  const heading = (
    <Box ref={headingRef} tabIndex={-1} outline="none">
      <StepFlowHeading title={title} description={description} />
    </Box>
  )

  return (
    <Stack
      gap={0}
      // The desktop card scrolls inside the window, so there the location
      // step is exactly one window tall (above the keyboard on a tablet).
      flex={mapFull ? { base: 1, lg: 'none' } : 1}
      minH={mapFull ? { base: 'screen', lg: 0 } : 'screen'}
      h={mapFull ? { lg: SCREEN_ABOVE_KEYBOARD } : undefined}
      bg="bg.canvas"
    >
      {banner}
      {header}
      <Box display={{ base: 'block', lg: 'none' }}>{progress}</Box>

      <Box
        as="main"
        position="relative"
        flex={1}
        minH={mapFull ? { lg: 0 } : undefined}
        display="flex"
        flexDirection="column"
        bg="bg.surface"
      >
        <Box
          position="absolute"
          top={0}
          left={0}
          right={0}
          zIndex={0}
          h={{
            base: COMPACT_MAP_H,
            lg: mapFull ? '100%' : TASK_DETAIL_DESKTOP_MAP_SPACER,
          }}
          transitionProperty={{ lg: 'height' }}
          transitionDuration={marketplaceMapMotion.duration}
          transitionTimingFunction={marketplaceMapMotion.easing}
          css={[
            {
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
              // Keep the Mapbox logo/attribution clear of the sheet's rounded top.
              '& .mapboxgl-ctrl-bottom-left, & .mapboxgl-ctrl-bottom-right': {
                bottom: { base: `${SHEET_OVER_MAP_PX}px`, lg: 0 },
              },
            },
            mapFull ? {} : mapCoveredCss,
          ]}
        >
          {map}
        </Box>

        {mapFull ? (
          <PageContainer
            gutters="lg"
            position="relative"
            zIndex={1}
            flex={1}
            minH={{ lg: 0 }}
            display="flex"
            flexDirection="column"
            pt={{
              base: `calc(${COMPACT_MAP_H} - ${SHEET_OVER_MAP_PX}px)`,
              lg: BELOW_DESKTOP_SEARCH,
            }}
            // The card ends above the cookie banner while that is open, or its
            // Continue would be behind it, with no page to scroll.
            pb={{
              base: 0,
              lg: `calc(24px + var(${COOKIE_BANNER_HEIGHT_VAR}, 0px))`,
            }}
            // The map is under this column: only the sheet takes touches.
            pointerEvents="none"
          >
            <Box
              data-create-task-card=""
              w="full"
              maxW={{ lg: DESKTOP_LOCATION_CARD_W }}
              flex={{ base: 1, lg: '0 1 auto' }}
              minH={{ lg: 0 }}
              display="flex"
              flexDirection="column"
              bg="bg.surface"
              borderTopRadius="2xl"
              borderBottomRadius={{ base: 0, lg: '2xl' }}
              borderWidth={{ base: 0, lg: '1px' }}
              borderColor="border.default"
              boxShadow="e2"
              overflow="clip"
              pointerEvents="auto"
              css={stageEnterCss}
            >
              <Box
                flex={{ base: 1, lg: '1 1 auto' }}
                minH={{ lg: 0 }}
                overflowY={{ lg: 'auto' }}
                px={{ ...STEP_FLOW_PX, lg: DESKTOP_LOCATION_CARD_PX }}
                pt={{ base: 5, md: 8, lg: 6 }}
                pb="form.bodyToAction"
                css={fieldsClearStickyBarCss}
                onFocus={keepFocusedFieldInView}
              >
                <StepFlowColumn>
                  {heading}
                  <StepFlowBody errorText={errorText}>{children}</StepFlowBody>
                </StepFlowColumn>
              </Box>
              <StepFlowActions
                {...actions}
                sticky
                px={{ ...STEP_FLOW_PX, lg: DESKTOP_LOCATION_CARD_PX }}
              />
            </Box>
          </PageContainer>
        ) : (
          <>
            {/* Desktop: room for the band and its overlay. */}
            <Box
              h={{ base: 0, lg: TASK_DETAIL_DESKTOP_MAP_SPACER }}
              flexShrink={0}
              position="relative"
              pointerEvents="none"
            >
              {bandOverlay ? (
                // Top of the band, clear of the Mapbox logo and attribution.
                <Box
                  position="absolute"
                  insetX={0}
                  top={3}
                  zIndex={1}
                  display={{ base: 'none', lg: 'block' }}
                >
                  <PageContainer display="flex">
                    <Box pointerEvents="auto">{bandOverlay}</Box>
                  </PageContainer>
                </Box>
              ) : null}
            </Box>
            <PageContainer
              gutters="lg"
              position="relative"
              zIndex={1}
              flex={1}
              display="grid"
              gridTemplateColumns={{
                base: '1fr',
                lg: 'minmax(280px, 320px) minmax(0, 1fr)',
              }}
              gap={{ base: 0, lg: 8 }}
              alignItems={{ base: 'stretch', lg: 'start' }}
              pb={{ base: 0, lg: 8 }}
              css={[stageEnterCss, formRises ? stageHoldsStillCss : {}]}
            >
              <Box
                display={{ base: 'none', lg: 'block' }}
                position="sticky"
                top={4}
                pt={2}
                px={2}
              >
                {stepper}
              </Box>
              <Box
                bg="bg.surface"
                borderRadius={{ base: 0, lg: '2xl' }}
                borderWidth={{ base: 0, lg: '1px' }}
                borderColor="border.default"
                boxShadow={{ base: 'none', lg: 'e2' }}
                display="flex"
                flexDirection="column"
                minW={0}
                overflow="clip"
                css={formRises ? formRisesCss : undefined}
              >
                <Box
                  flex={1}
                  px={STEP_FLOW_PX}
                  pt={{ base: 5, md: 8 }}
                  pb="form.bodyToAction"
                  css={fieldsClearStickyBarCss}
                  onFocus={keepFocusedFieldInView}
                >
                  <StepFlowColumn
                    key={stepKey}
                    data-step-in={stepSlides ? stepDirection : undefined}
                    css={
                      stepSlides && stepDirection
                        ? stepInCss(stepDirection)
                        : undefined
                    }
                  >
                    {heading}
                    <StepFlowBody errorText={errorText}>
                      {children}
                    </StepFlowBody>
                  </StepFlowColumn>
                </Box>
                <StepFlowActions {...actions} sticky />
              </Box>
            </PageContainer>
          </>
        )}
      </Box>
    </Stack>
  )
}
