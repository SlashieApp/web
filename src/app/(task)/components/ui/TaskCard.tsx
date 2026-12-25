'use client'

import { Box, HStack, Skeleton, Stack, Text, chakra } from '@chakra-ui/react'
import type { MouseEvent, ReactNode } from 'react'
import { Fragment } from 'react'
import { LuBookmark, LuChevronRight } from 'react-icons/lu'

import type { WorkerQuoteRow } from '@/app/(dashboard)/helpers/workerQuoteJobs'
import { ReportControl } from '@/content/trust/ReportControl'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { Badge, Card, IconButton, Link, Thumbnail } from '@ui'

import { sdlFigure, sdlFocusRing, sdlMotion } from '@/theme/styles'
import {
  TASK_CARD_NARROW,
  taskCardLayout,
  taskCardMetaMinHeight,
  taskCardTitleMinHeight,
} from '@/theme/taskCard'

import {
  type TaskCardMetaPart,
  taskCardMetaParts,
} from '../../helpers/taskBrowseHelpers'
import { setTaskHandoff } from '../../helpers/taskCardHandoff'
import { shownTaskCategory } from '../../helpers/taskCategories'
import bag from '../i11n.json'
import { TaskCardWorkerQuote } from './TaskCardWorkerQuote'
import { TaskRolePill } from './TaskRolePill'

/** One row of pills; anything past the edge fades out before the ⋮ button. */
const BADGE_ROW_FADE = {
  maskImage: 'linear-gradient(to right, #000 calc(100% - 1.5rem), transparent)',
  WebkitMaskImage:
    'linear-gradient(to right, #000 calc(100% - 1.5rem), transparent)',
} as const

/** The price and a lead time are figures: 600 with tabular figures, in ink. */
const META_PART_STYLE = {
  budget: { ...sdlFigure, color: 'text.default' },
  muted: { fontWeight: 500, color: 'text.muted' },
  lead: { ...sdlFigure, color: 'text.default' },
  overdue: { ...sdlFigure, color: 'status.danger.fg' },
} as const

/** Category and status tags under the title: shorter than the 26px badge. */
const thinTag = {
  flexShrink: 0,
  h: '18px',
  minH: '18px',
  px: 1.5,
  py: 0,
  // 11px is the smallest UI text (FE-622); the tag keeps its 18px height.
  fontSize: '11px',
  lineHeight: '16px',
} as const

/**
 * The narrow home card's head with a two-line title is still no taller than
 * the photo: 2px between its rows, and 2px of the card's padding above and 6px
 * below given to it. So every home card stays one height, one title line or two.
 */
const HOME_HEAD_CSS = {
  [TASK_CARD_NARROW]: { gap: 0.5, mt: -0.5, mb: -1.5 },
} as const

/** The ⋮ and the bookmark on a touch screen. */
const OPTIONS_SHOWN = { opacity: 1, pointerEvents: 'auto' } as const
const OPTIONS_AWAY = { opacity: 0, pointerEvents: 'none' } as const

function metaPartStyle(
  part: TaskCardMetaPart,
  timingTone: TaskCardTask['timingTone'],
): keyof typeof META_PART_STYLE {
  if (part.kind === 'budget') return 'budget'
  if (part.kind === 'timing' && timingTone) return timingTone
  return 'muted'
}

/** Card-shaped task for list/carousel rows (`location` maps to the pin/meta line). */
export type TaskCardTask = {
  id: string
  title: string
  description: string
  location: string
  /** "£60", or "Open budget"; empty omits the £ slot (My Tasks' own rows). */
  priceLabel: string
  /** The small label beside the amount: "Fixed price", "Per day", "per room" (FE-584). */
  priceUnitLabel?: string
  /**
   * Category labels as saved, one pill each on a single row that fades at the
   * end. The card puts them in the reader's language (FE-755).
   */
  categories?: readonly string[]
  /** You posted it, or you've quoted on it: a pill before the categories. */
  viewerRole?: 'hosted' | 'quoted'
  distanceLabel?: string
  /** Compact schedule line, e.g. "Flexible" / "Tomorrow". */
  timingLabel?: string
  /** `lead` puts the timing first as a figure (a booked job); `overdue` also turns it red. */
  timingTone?: 'lead' | 'overdue'
  /** Quote-count line, e.g. "5 quotes" (owner/worker lists only). */
  quotesLabel?: string
  /** What the task asks of you now, in ink in place of `quotesLabel` (My Tasks). */
  askLabel?: string
  /** Public views line from GraphQL (`task.views`); fallback when quotes are unavailable. */
  viewsLabel?: string
  thumbnailSrc?: string
  /** Marked urgent (FE-603, Slashie Pro): an "Urgent" tag at the top, after the time. */
  urgent?: boolean
  /**
   * `home`: the home list and its carousel (Ryan 22 Nov). The time is a tag at
   * the top of the card, and the card draws no budget and no distance: the map
   * pills above already show both. The laptop list asks for the price back
   * (`showPrice`). With no scan line left to wrap, every home card is the same
   * height (the tag row and one title line). `priceLabel` and `distanceLabel`
   * are still carried, for the task page the card opens.
   */
  layout?: 'home'
}

type TaskCardShared = {
  detailsHref?: string
  detailsCtaLabel?: string
  /** Fires when the details CTA link is clicked (analytics / handoff). */
  onOpenDetails?: () => void
  isActive?: boolean
  /** Taller selected-row treatment (web list). Anatomy stays the same. */
  isExpanded?: boolean
  /** When false, hides the details CTA (e.g. unselected rows in web TaskList). */
  showDetailsCta?: boolean
  /** Bookmark state; the button renders only when `onToggleSave` is provided. */
  isSaved?: boolean
  /** Toggles the bookmark. Absent until the save-task API exists. */
  onToggleSave?: () => void
  /** Overrides default “select on map” label when `onActivate` opens task detail. */
  activateAriaLabel?: string
  /** Cursor on the activatable shell (e.g. `grab` in a draggable carousel). */
  activateCursor?: 'pointer' | 'grab'
  /**
   * `gesture` — plain surface so horizontal swipes reach Embla (mobile carousel).
   * `button` — focusable control (lists, keyboard).
   */
  activateMode?: 'button' | 'gesture'
  /**
   * When true, `onActivate` navigates to task detail (second click on the
   * selected web row, or a centered mobile card). Arms the shared-element
   * morph. First-click map selection should leave this false.
   */
  navigateOnActivate?: boolean
  onActivate?: () => void
  /**
   * The price on a home card, first in the tag row (FE-703): for the laptop
   * search list, where the pins are apart from the cards. On a phone the pin
   * is right above its card, so the card leaves it out.
   */
  showPrice?: boolean
  /** Status pills after the role pill, e.g. Closed (My Tasks). */
  tags?: readonly string[]
  /** Replaces the default ⋮ menu (Report task). */
  menu?: ReactNode
  /** One button under the row (My Tasks' Needs you); taps don't open the card. */
  action?: ReactNode
}

type TaskCardWithTask = TaskCardShared & {
  task: TaskCardTask
}

export type TaskCardWorkerQuoteProps = WorkerQuoteRow & {
  variant: 'workerQuote'
  /** Storybook / tests: start with timeline and details visible. */
  initialExpanded?: boolean
}

type TaskCardBrowseProps = TaskCardWithTask & {
  variant?: 'browse'
}

type TaskCardLoadingProps = {
  loading: true
}

export type TaskCardProps =
  | TaskCardBrowseProps
  | TaskCardWorkerQuoteProps
  | TaskCardLoadingProps

function isTaskCardLoading(
  props: TaskCardProps,
): props is TaskCardLoadingProps {
  return 'loading' in props && props.loading === true
}

function isWorkerQuoteCard(
  props: TaskCardProps,
): props is TaskCardWorkerQuoteProps {
  return 'variant' in props && props.variant === 'workerQuote'
}

export function TaskCard(props: TaskCardProps) {
  if (isTaskCardLoading(props)) {
    return <TaskCardLoading />
  }

  if (isWorkerQuoteCard(props)) {
    return <TaskCardWorkerQuote {...props} />
  }

  return <TaskCardBrowse {...props} />
}

/** The photo's corners: the card's radius, less its 1px border. */
const PHOTO_RADIUS = 'calc({radii.lg} - 1px)'

/**
 * Task-card-shaped placeholder used while the home list loads: the photo
 * block edge to edge on the left, then the tag row and the title in the
 * card's own line boxes, so it is as tall as a home card (no scan line).
 */
function TaskCardLoading() {
  return (
    <Card p={0} maxW="full" aria-hidden>
      <HStack gap={0} align="stretch">
        <Skeleton
          boxSize={taskCardLayout.photoWidth}
          flexShrink={0}
          alignSelf="flex-start"
          borderRadius={0}
          borderLeftRadius={PHOTO_RADIUS}
        />
        <Stack
          flex={1}
          minW={0}
          gap={1.5}
          p={3}
          ps={{ base: 3, md: 3.5 }}
          pe={12}
        >
          <Stack gap={1}>
            <HStack minH={taskCardLayout.badgeRowMinHeight}>
              <Skeleton h="12px" w="30%" borderRadius="full" />
            </HStack>
            <HStack
              minH={taskCardTitleMinHeight}
              fontSize="md"
              lineHeight={taskCardLayout.titleLineHeight}
            >
              <Skeleton h="16px" w="78%" borderRadius="md" />
            </HStack>
          </Stack>
        </Stack>
      </HStack>
    </Card>
  )
}

function TaskCardBrowse(props: TaskCardBrowseProps) {
  const t = useI11n(bag)
  const locale = useLocale()
  const isActive = props.isActive ?? false
  const isExpanded = props.isExpanded ?? false
  const showDetailsCta = props.showDetailsCta ?? false
  const isSaved = props.isSaved ?? false
  const onToggleSave = props.onToggleSave
  const onActivate = props.onActivate
  const onOpenDetails = props.onOpenDetails
  const navigateOnActivate = props.navigateOnActivate ?? false
  const activateCursor = props.activateCursor ?? 'pointer'
  const activateMode = props.activateMode ?? 'button'
  const tags = props.tags ?? []

  const cardTask = props.task
  const detailsHref = props.detailsHref ?? `/tasks/${props.task.id}`

  const {
    id: taskId,
    title,
    priceLabel,
    priceUnitLabel,
    categories = [],
    viewerRole,
    distanceLabel,
    timingLabel,
    timingTone,
    quotesLabel,
    askLabel,
    thumbnailSrc,
    urgent = false,
  } = cardTask

  const seedHandoff = () => {
    setTaskHandoff(cardTask)
  }

  const handleActivate = onActivate
    ? () => {
        if (navigateOnActivate) seedHandoff()
        onActivate()
      }
    : undefined

  const detailsCtaLabel = props.detailsCtaLabel ?? t.detailsCta
  const activateAriaLabel =
    props.activateAriaLabel ?? formatMessage(t.selectOnMap, { title })
  // The home card (22 Nov): the time is a tag at the top, and there is no
  // budget or distance line.
  const isHome = cardTask.layout === 'home'
  const homePrice = isHome && props.showPrice ? priceLabel.trim() : ''
  const timeEyebrow = timingLabel?.trim() || (urgent ? t.urgentTag : '')
  const metaParts = isHome
    ? []
    : taskCardMetaParts({
        priceLabel,
        priceUnitLabel,
        distanceLabel,
      })

  const handleToggleSave = onToggleSave
    ? (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation()
        onToggleSave()
      }
    : undefined

  // The whole card is one button (select on the map, or open the task): a
  // real <button> stretched over the card, under the card's other controls.
  const stretchedActivate =
    handleActivate && activateMode === 'button' ? (
      <chakra.button
        type="button"
        data-task-card-activate=""
        aria-current={isActive ? 'true' : undefined}
        aria-label={activateAriaLabel}
        onClick={handleActivate}
        position="absolute"
        inset={0}
        zIndex={1}
        m={0}
        p={0}
        border="none"
        borderRadius="lg"
        bg="transparent"
        cursor={activateCursor}
        _focusVisible={sdlFocusRing}
      />
    ) : null

  // Touch: what can't be seen takes no tap (it is the card's). A press must
  // not bring the ⋮ in under the finger, or that tap reaches neither, so only
  // being picked or keyboard focus shows it. A card that can't be picked (a
  // public profile's) always shows it, or nothing ever would.
  const canBePicked = Boolean(onActivate) || props.isActive !== undefined
  const touchOptions = isActive || !canBePicked ? OPTIONS_SHOWN : OPTIONS_AWAY

  const shell = (
    <Card
      isActive={isActive}
      p={0}
      overflow="visible"
      position="relative"
      maxW="full"
      bg="bg.surface"
      boxShadow={isExpanded ? 'e2' : 'e1'}
      transitionProperty="background-color, box-shadow, transform, border-color"
      transitionDuration={sdlMotion.duration.base}
      transitionTimingFunction={sdlMotion.easing.standard}
      // A card's own menu (My Tasks) stays visible; the browse ⋮ waits for
      // hover, focus or selection.
      css={
        props.menu
          ? { _hover: { boxShadow: onActivate ? 'e2' : undefined } }
          : {
              '& [data-task-card-options]': {
                opacity: 0,
                transitionProperty: 'opacity',
                transitionDuration: sdlMotion.duration.base,
                transitionTimingFunction: sdlMotion.easing.standard,
              },
              _hover: {
                boxShadow: onActivate ? 'e2' : undefined,
                '& [data-task-card-options]': { opacity: 1 },
              },
              _focusWithin: {
                '& [data-task-card-options]': { opacity: 1 },
              },
              '@media (hover: none)': {
                '& [data-task-card-options]': touchOptions,
                _focusWithin: {
                  '& [data-task-card-options]': touchOptions,
                },
                '&:has(:focus-visible)': {
                  '& [data-task-card-options]': OPTIONS_SHOWN,
                },
              },
            }
      }
    >
      <HStack gap={0} align="stretch">
        {/* The photo: the card's left side, top to bottom (FE-502). */}
        <Box
          data-task-card-photo
          position="relative"
          flexShrink={0}
          alignSelf="flex-start"
          boxSize={taskCardLayout.photoWidth}
          overflow="hidden"
          borderLeftRadius={PHOTO_RADIUS}
        >
          <Thumbnail
            alt={formatMessage(t.photoAlt, { title })}
            src={thumbnailSrc}
            size="md"
            position="absolute"
            inset={0}
            minW={0}
            aspectRatio="auto"
            borderRadius={0}
          />
        </Box>
        <Box
          flex={1}
          minW={0}
          position="relative"
          p={3}
          ps={{ base: 3, md: 3.5 }}
          pe={12}
        >
          <Stack flex={1} minW={0} gap={1.5}>
            {/* What the title asks for its width: the card's text column. */}
            <Box w="full" containerType="inline-size">
              <Stack
                gap={1}
                minW={0}
                align="flex-start"
                css={isHome ? HOME_HEAD_CSS : undefined}
              >
                <HStack
                  gap={2}
                  w="full"
                  minW={0}
                  minH="16px"
                  justify="space-between"
                  align="center"
                >
                  <Text
                    data-task-card-time
                    data-urgent={urgent || undefined}
                    fontSize="xs"
                    fontWeight={timingTone === 'lead' ? 600 : 500}
                    letterSpacing="0.04em"
                    textTransform="uppercase"
                    lineHeight="1"
                    color={
                      timingTone === 'overdue'
                        ? 'status.danger.fg'
                        : urgent
                          ? 'status.premium.fg'
                          : 'text.subtle'
                    }
                    lineClamp={1}
                    minW={0}
                  >
                    {timeEyebrow}
                  </Text>
                  {viewerRole === 'hosted' ? (
                    <Text
                      data-task-card-posted
                      // 18 tall in a 16 row: it must not make the card taller.
                      my="-1px"
                      flexShrink={0}
                      fontSize="10px"
                      fontWeight={600}
                      lineHeight="1"
                      letterSpacing="0.04em"
                      textTransform="uppercase"
                      color="status.success.fg"
                      bg="status.success.soft"
                      ps={2.5}
                      pe={2}
                      py={1}
                      css={{
                        clipPath:
                          'polygon(8px 0, 100% 0, 100% 100%, 8px 100%, 0 50%)',
                      }}
                    >
                      {t.viewerRole.hosted}
                    </Text>
                  ) : null}
                </HStack>
                <Text
                  fontSize="md"
                  fontWeight={500}
                  letterSpacing="-0.01em"
                  color="text.default"
                  lineHeight={taskCardLayout.titleLineHeight}
                  lineClamp={taskCardLayout.titleLines}
                  css={{
                    [TASK_CARD_NARROW]: {
                      WebkitLineClamp: taskCardLayout.narrowTitleLines,
                    },
                  }}
                  minH={taskCardTitleMinHeight}
                  maxW="full"
                >
                  {title}
                </Text>
                <HStack
                  data-task-card-tags
                  gap={1}
                  w="full"
                  minW={0}
                  minH="18px"
                  overflow="hidden"
                  flexWrap="nowrap"
                  align="center"
                  css={
                    homePrice ||
                    viewerRole === 'quoted' ||
                    tags.length > 0 ||
                    categories.length > 0
                      ? BADGE_ROW_FADE
                      : undefined
                  }
                >
                  {homePrice ? (
                    <Text
                      data-task-card-price=""
                      flexShrink={0}
                      me={1}
                      fontSize="sm"
                      lineHeight="18px"
                      {...META_PART_STYLE.budget}
                    >
                      {homePrice}
                      {priceUnitLabel ? (
                        <Text
                          as="span"
                          ms={1}
                          fontSize="xs"
                          fontWeight={500}
                          color="text.muted"
                        >
                          {priceUnitLabel}
                        </Text>
                      ) : null}
                    </Text>
                  ) : null}
                  {viewerRole === 'quoted' ? (
                    <TaskRolePill {...thinTag} role={viewerRole} />
                  ) : null}
                  {tags.map((tag) => (
                    <Badge
                      key={`tag-${tag}`}
                      shape="pill"
                      variant="neutral"
                      {...thinTag}
                    >
                      {tag}
                    </Badge>
                  ))}
                  {categories.map((category) => (
                    <Badge
                      key={category}
                      shape="pill"
                      variant="neutral"
                      {...thinTag}
                    >
                      {shownTaskCategory(category, locale, categories)}
                    </Badge>
                  ))}
                </HStack>
              </Stack>
            </Box>

            <HStack
              data-task-card-meta
              // The home card has no scan line at all, not an empty one.
              display={isHome ? 'none' : undefined}
              gap={1}
              minW={0}
              minH={taskCardMetaMinHeight}
              flexWrap="wrap"
              align="center"
              fontSize="sm"
              lineHeight={taskCardLayout.metaLineHeight}
            >
              {metaParts.map((part, index) => {
                const isFirst = index === 0
                const label = (
                  <Text
                    fontSize="sm"
                    lineClamp={1}
                    {...META_PART_STYLE[metaPartStyle(part, timingTone)]}
                  >
                    {part.label}
                    {part.detail ? (
                      <Text
                        as="span"
                        ms={1}
                        fontSize="xs"
                        fontWeight={500}
                        color="text.muted"
                      >
                        {part.detail}
                      </Text>
                    ) : null}
                  </Text>
                )
                return (
                  <Fragment key={part.kind}>
                    {isFirst ? null : (
                      <Text
                        as="span"
                        color="text.muted"
                        fontSize="xs"
                        aria-hidden
                      >
                        ·
                      </Text>
                    )}
                    {label}
                  </Fragment>
                )
              })}
            </HStack>

            {askLabel ? (
              <Text
                fontSize="sm"
                fontWeight={500}
                color="text.default"
                lineClamp={2}
              >
                {askLabel}
              </Text>
            ) : quotesLabel ? (
              <Text
                fontSize="xs"
                {...sdlFigure}
                color="text.muted"
                lineClamp={1}
              >
                {quotesLabel}
              </Text>
            ) : null}
          </Stack>

          {props.action ? (
            <Box
              pt={3}
              // Above the card's stretched button, so it takes its own taps.
              position="relative"
              zIndex={2}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {props.action}
            </Box>
          ) : null}

          <HStack
            data-task-card-options
            position="absolute"
            top={1}
            right={1}
            gap={0}
            zIndex={3}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {props.menu ?? (
              <ReportControl
                kind="task"
                targetId={taskId}
                targetTitle={title}
                targetMeta={
                  [
                    cardTask.location,
                    categories[0] && shownTaskCategory(categories[0], locale),
                  ]
                    .filter(Boolean)
                    .join(' · ') || undefined
                }
                targetImageSrc={thumbnailSrc}
                variant="overflow"
              />
            )}
            {handleToggleSave ? (
              <IconButton
                aria-label={formatMessage(
                  isSaved ? t.bookmarkRemove : t.bookmarkAdd,
                  { title },
                )}
                aria-pressed={isSaved}
                onClick={handleToggleSave}
                color={isSaved ? 'text.link' : 'text.muted'}
              >
                <LuBookmark
                  size={18}
                  strokeWidth={2}
                  fill={isSaved ? 'currentColor' : 'none'}
                />
              </IconButton>
            ) : null}
          </HStack>
        </Box>

        {/* The details arrow (FE-622). It sits in the 48px the words already
            leave free on the right for the ⋮ button, so the title is as wide
            selected as at rest: nothing is cut short when a card is picked.
            The ⋮ button is on top of it; the arrow sits below that. It fades
            in, sliding 8px from the right; it never takes width. */}
        <Box
          data-task-card-details
          position="absolute"
          top={0}
          right={0}
          bottom={0}
          zIndex={2}
          display="flex"
          overflow="hidden"
          borderLeftRadius={0}
          borderRightRadius={PHOTO_RADIUS}
          w="48px"
          opacity={showDetailsCta ? 1 : 0}
          transform={showDetailsCta ? 'translateX(0)' : 'translateX(8px)'}
          pointerEvents={showDetailsCta ? 'auto' : 'none'}
          aria-hidden={!showDetailsCta}
          transitionProperty="opacity, transform"
          transitionDuration={sdlMotion.duration.moderate}
          transitionTimingFunction={sdlMotion.easing.decelerate}
          css={{
            '@media (prefers-reduced-motion: reduce)': {
              transition: 'none',
              transform: 'none',
            },
          }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Link
            href={detailsHref}
            aria-label={detailsCtaLabel}
            tabIndex={showDetailsCta ? 0 : -1}
            display="flex"
            alignItems="center"
            justifyContent="center"
            flexShrink={0}
            w="48px"
            minW="48px"
            h="full"
            // Clear of the ⋮ button above it (a 44px control, 4px from the top).
            pt="44px"
            borderLeftRadius={0}
            borderRightRadius={PHOTO_RADIUS}
            bg="status.success.soft"
            color="status.success.fg"
            _hover={{
              textDecoration: 'none',
              bg: 'status.success.border',
              color: 'status.success.fg',
            }}
            _focusVisible={sdlFocusRing}
            onClick={() => {
              seedHandoff()
              onOpenDetails?.()
            }}
          >
            <LuChevronRight size={22} aria-hidden />
          </Link>
        </Box>
      </HStack>
      {stretchedActivate}
    </Card>
  )

  if (onActivate) {
    if (activateMode === 'gesture') {
      return (
        <Box
          w="full"
          cursor={activateCursor}
          aria-current={isActive ? 'true' : undefined}
          aria-label={activateAriaLabel}
          onClick={handleActivate}
          css={{
            touchAction: 'pan-y',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          {shell}
        </Box>
      )
    }

    // A plain container (FE-375). The card's one action is the stretched
    // button inside it; the details link, the bookmark and the ⋮ menu are
    // its siblings, not controls nested in a `role="button"`.
    return (
      <Box w="full" m={0} p={0} borderRadius="lg" textAlign="left">
        {shell}
      </Box>
    )
  }

  return shell
}
