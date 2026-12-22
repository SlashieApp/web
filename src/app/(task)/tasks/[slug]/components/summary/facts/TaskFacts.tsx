'use client'

import {
  Box,
  HStack,
  Image,
  Skeleton,
  Stack,
  Text,
  Wrap,
  chakra,
} from '@chakra-ui/react'
import { TaskPaymentMethod } from '@codegen/schema'
import {
  type ReactNode,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react'
import type { IconType } from 'react-icons'
import {
  LuBanknote,
  LuCalendar,
  LuCalendarCheck,
  LuCalendarClock,
  LuCreditCard,
  LuLandmark,
  LuMapPin,
  LuTag,
} from 'react-icons/lu'

import {
  taskBudgetBag,
  taskBudgetUnitLabel,
} from '@/app/(task)/helpers/taskBudget/taskBudget'
import {
  paymentMethodsLine,
  taskPaymentBag,
  taskPaymentMethods,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import { publicProfilePath } from '@/app/helpers/publicProfilePath'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlFocusRing } from '@/theme/styles'
import { RichTextView } from '@/ui/RichText'
import { mapsDirectionsUrl } from '@/utils/mapsDirectionsUrl'
import { orderBookedDatetime } from '@/utils/orderHelpers'
import { formatPrice } from '@/utils/price'
import { formatTimeSlotLabel, isTimeSlotPast } from '@/utils/timeSlots'
import { Avatar, Badge, Button, DetailRow, ImagePreview, Link } from '@ui'

import { useTaskDetail } from '../../../context/TaskDetailProvider'
import { quoteBudgetComparison } from '../../../helpers/quoteBudgetComparison'
import {
  type TaskDetailTimeChip,
  taskDetailCategoryChips,
  taskDetailLocationTown,
  taskDetailTimeChip,
} from '../../../helpers/taskDetailMetaTags'
import {
  taskBudgetDisplayLine,
  taskDetailLocationLabel,
} from '../../../helpers/taskDetailUtils'
import bag from '../../../i11n.json'

const LINE_BOX = 'calc(0.875rem * 1.5)'
const DESCRIPTION_LINES = 6
const DATE_LOCALE = { en: 'en-GB', 'zh-hk': 'zh-HK' } as const
const MINUTE_MS = 60_000

const PhotoButton = chakra('button')

function subscribeMinute(onChange: () => void) {
  const id = window.setInterval(onChange, MINUTE_MS)
  return () => window.clearInterval(id)
}

/** Current minute on the client, null while server rendering. */
function useClientMinute(): number | null {
  return useSyncExternalStore(
    subscribeMinute,
    () => Math.floor(Date.now() / MINUTE_MS),
    () => null,
  )
}

/** The time to the minute, and whether it is the reader's own clock yet. */
export function useClientNow(): { now: Date; known: boolean } {
  const minute = useClientMinute()
  return {
    now: minute == null ? new Date() : new Date(minute * MINUTE_MS),
    known: minute != null,
  }
}

/** `Intl` locale for dates and times. */
export function useDateLocale(): string {
  return DATE_LOCALE[useLocale()]
}

function LineSkeleton({ width }: { width: string }) {
  return <Skeleton h={LINE_BOX} w={width} borderRadius="md" />
}

/** One icon per way to pay, so three pills in a row are told apart at a glance. */
const PAYMENT_ICON: Record<TaskPaymentMethod, IconType> = {
  [TaskPaymentMethod.Cash]: LuBanknote,
  [TaskPaymentMethod.BankTransfer]: LuLandmark,
  [TaskPaymentMethod.Card]: LuCreditCard,
}

/** Date (and time) badge, plus a countdown badge once the client clock is known. */
function TimeBadges({
  chip,
  label,
  minute,
}: {
  chip: TaskDetailTimeChip
  label: string
  minute: number | null
}) {
  return (
    <Wrap gap={1.5}>
      <Badge variant={chip.tone} shape="pill">
        {label}
      </Badge>
      {minute != null && chip.countdown ? (
        <Badge variant={chip.tone} shape="pill" dot>
          {chip.countdown}
        </Badge>
      ) : null}
    </Wrap>
  )
}

/**
 * A label with its amount at the end of the row, as a totals line reads
 * (FE-638): the budget, the agreed total, each side of a quote. `strong` is
 * the one amount the group is about.
 */
export function AmountRow({
  label,
  amount,
  detail,
  detailColor = 'text.muted',
  strong = false,
}: {
  label: string
  /** Left out when the label is the whole line ("Open budget"). */
  amount?: string
  detail?: ReactNode
  detailColor?: string
  strong?: boolean
}) {
  return (
    <Stack gap={0.5} data-amount-row>
      <HStack justify="space-between" align="baseline" gap={3}>
        <Text
          fontSize="sm"
          fontWeight={500}
          color="text.default"
          lineHeight="short"
          minW={0}
        >
          {label}
        </Text>
        {amount ? (
          <Text
            fontSize={strong ? 'lg' : 'sm'}
            {...sdlFigure}
            color="text.default"
            lineHeight="short"
            flexShrink={0}
          >
            {amount}
          </Text>
        ) : null}
      </HStack>
      {detail ? (
        <Box fontSize="sm" color={detailColor} lineHeight="short">
          {detail}
        </Box>
      ) : null}
    </Stack>
  )
}

/** A category is neutral (green is for state); each links to search. */
function CategoryChip({
  label,
  href,
}: {
  label: string
  href: string | null
}) {
  const chip = (
    <Badge variant="neutral" shape="pill">
      {label}
    </Badge>
  )
  if (!href) return chip
  return (
    <Link
      href={href}
      display="inline-flex"
      borderRadius="full"
      _hover={{ textDecoration: 'none', opacity: 0.85 }}
    >
      {chip}
    </Link>
  )
}

/** Description clamped to six lines, with Show more once it overflows. */
function Description({ text }: { text: string }) {
  const t = useI11n(bag)
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const check = () => setOverflows(node.scrollHeight > node.clientHeight + 1)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Stack gap={1} align="flex-start">
      <Box
        ref={measure}
        fontSize="md"
        color="text.default"
        lineHeight="tall"
        lineClamp={expanded ? undefined : DESCRIPTION_LINES}
      >
        <RichTextView value={text} />
      </Box>
      {expanded || overflows ? (
        <Button
          variant="ghost"
          size="sm"
          px={0}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t.details.showLess : t.details.showMore}
        </Button>
      ) : null}
    </Stack>
  )
}

/**
 * The posted budget as a totals line: what the amount is for, then the
 * amount. "Open budget" alone when there is none (FE-584). Under it, every
 * payment method the poster accepts, one pill each (FE-599).
 */
export function BudgetFact() {
  const { task, seed } = useTaskDetail()
  const budgetCopy = useI11n(taskBudgetBag)
  const line = task
    ? taskBudgetDisplayLine(task, 'visitor', budgetCopy.open)
    : seed?.priceLabel
  const kind = taskBudgetUnitLabel(task?.budget, budgetCopy)
  const paymentCopy = useI11n(taskPaymentBag)
  const methods = taskPaymentMethods(task)

  return (
    <Stack gap={2} data-fact="budget">
      {!line ? (
        <LineSkeleton width="42%" />
      ) : kind ? (
        <AmountRow label={kind} amount={line} strong />
      ) : (
        <AmountRow label={line} />
      )}
      {methods.length > 0 ? (
        <Wrap gap={1.5} data-payment-methods={methods.join(' ')}>
          {methods.map((method) => {
            const Icon = PAYMENT_ICON[method]
            return (
              <Badge key={method} variant="neutral" shape="pill">
                <Icon aria-hidden />
                {paymentCopy.method[method]}
              </Badge>
            )
          })}
        </Wrap>
      ) : null}
    </Stack>
  )
}

/** Payment method alone, when the headline already gives the amount. */
export function PaymentFact() {
  const { task } = useTaskDetail()
  const payment = paymentMethodsLine(task, useI11n(taskPaymentBag))
  if (!payment) return null
  return (
    <DetailRow icon={<LuCreditCard />} compact>
      {payment}
    </DetailRow>
  )
}

/** The worker's pending quote against the budget, and the times they offered. */
export function MyQuoteFact() {
  const { task, myQuote } = useTaskDetail()
  const t = useI11n(bag)
  const budgetCopy = useI11n(taskBudgetBag)
  const paymentCopy = useI11n(taskPaymentBag)
  const locale = useDateLocale()
  if (!task || !myQuote?.price) return null

  const comparison =
    task.budget?.amount != null
      ? quoteBudgetComparison(task.budget.amount, myQuote.price.amount)
      : null
  const versus =
    comparison?.kind === 'match'
      ? { text: t.cta.matchesBudget, color: 'text.muted' }
      : comparison
        ? {
            text: formatMessage(
              comparison.kind === 'under'
                ? t.cta.underBudget
                : t.cta.overBudget,
              {
                amount: formatPrice({
                  amount: comparison.difference,
                  currency: myQuote.price.currency,
                }),
              },
            ),
            color:
              comparison.kind === 'under'
                ? 'status.success.fg'
                : 'status.warning.fg',
          }
        : null

  return (
    <Stack gap={2} data-fact="myQuote">
      <AmountRow
        label={t.cta.clientBudget}
        amount={taskBudgetDisplayLine(task, 'visitor', budgetCopy.open)}
        detail={[
          taskBudgetUnitLabel(task.budget, budgetCopy),
          paymentMethodsLine(task, paymentCopy),
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <AmountRow
        label={t.cta.askingPrice}
        amount={formatPrice(myQuote.price)}
        detail={versus?.text}
        detailColor={versus?.color}
        strong
      />
      {myQuote.proposedSlots.length > 0 ? (
        <DetailRow
          icon={<LuCalendarClock />}
          label={t.quotes.proposedTimes}
          compact
        >
          <Stack gap={1}>
            {myQuote.proposedSlots.map((slot) => {
              const past = isTimeSlotPast(slot)
              return (
                <Text key={slot.id} color={past ? 'text.muted' : undefined}>
                  {formatTimeSlotLabel(slot, locale)}
                  {past ? ` · ${t.quotes.pastSlot}` : ''}
                </Text>
              )
            })}
          </Stack>
        </DetailRow>
      ) : null}
    </Stack>
  )
}

/** The poster's preferred time, with a countdown when it's close. */
export function PreferredTimeFact() {
  const { task } = useTaskDetail()
  const t = useI11n(bag)
  const locale = useDateLocale()
  const minute = useClientMinute()
  // Day labels need a clock; the countdown waits for the client minute.
  const now = minute == null ? new Date() : new Date(minute * MINUTE_MS)
  const chip = task ? taskDetailTimeChip(task, t.meta, now, locale) : null

  return (
    <DetailRow icon={<LuCalendar />} compact>
      {chip ? (
        <TimeBadges chip={chip} label={chip.label} minute={minute} />
      ) : (
        <LineSkeleton width="45%" />
      )}
    </DetailRow>
  )
}

/** The booked slot, with a countdown before it starts. */
export function BookedTimeFact() {
  const { myOrder } = useTaskDetail()
  const t = useI11n(bag)
  const locale = useDateLocale()
  const minute = useClientMinute()
  if (!myOrder) return null
  const now = minute == null ? new Date() : new Date(minute * MINUTE_MS)
  const chip = taskDetailTimeChip(
    { datetime: orderBookedDatetime(myOrder) },
    t.meta,
    now,
    locale,
  )

  return (
    <DetailRow icon={<LuCalendarCheck />} compact>
      <TimeBadges
        chip={chip}
        label={formatTimeSlotLabel(
          { start: myOrder.bookedStart, end: myOrder.bookedEnd },
          locale,
        )}
        minute={minute}
      />
    </DetailRow>
  )
}

/**
 * "Near {town}" for everyone else (the map shows the approximate area and
 * says so); the exact address for the poster and the booked worker (who also
 * gets Open in Maps).
 */
export function LocationFact() {
  const { task, seed, myOrder, permissions, locationAccess } = useTaskDetail()
  const t = useI11n(bag)
  const exact = locationAccess === 'exact'
  const label = task
    ? taskDetailLocationLabel({
        task,
        myOrder,
        showExactLocation: exact,
        copy: t.details,
      })
    : seed?.location
  // Directions to the booked address: only inside the exact branch.
  const lat = exact ? myOrder?.snapshot.location?.lat : undefined
  const lng = exact ? myOrder?.snapshot.location?.lng : undefined
  const mapsHref =
    typeof lat === 'number' && typeof lng === 'number'
      ? mapsDirectionsUrl(lat, lng)
      : null
  // FE-70: the poster is told what workers see before acceptance. `exact` is
  // the poster or the accepted worker; `isOwner` tells them apart.
  const note =
    !myOrder && exact && permissions.isOwner
      ? t.details.locationOwnerNote
      : undefined

  return (
    <DetailRow icon={<LuMapPin />} subLine={note} compact>
      {!label ? (
        <LineSkeleton width="55%" />
      ) : exact ? (
        <Stack gap={1} align="flex-start">
          <Text as="span">{label}</Text>
          {mapsHref ? (
            <Link
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              fontSize="sm"
            >
              {t.booking.openMaps}
            </Link>
          ) : null}
        </Stack>
      ) : (
        <span>
          {formatMessage(t.details.nearTown, {
            town: taskDetailLocationTown(label),
          })}
        </span>
      )}
    </DetailRow>
  )
}

export function CategoriesFact() {
  const { task } = useTaskDetail()
  const categories = task ? taskDetailCategoryChips(task) : null
  if (categories?.length === 0) return null

  return (
    <DetailRow icon={<LuTag />} compact>
      {categories ? (
        <Wrap gap={1.5}>
          {categories.map((category) => (
            <CategoryChip
              key={category.label.toLowerCase()}
              label={category.label}
              href={category.href}
            />
          ))}
        </Wrap>
      ) : (
        <LineSkeleton width="35%" />
      )}
    </DetailRow>
  )
}

export function PostedByFact() {
  const { task, permissions } = useTaskDetail()
  const t = useI11n(bag)
  const posterId = task?.poster?.id?.trim()
  if (!task || !posterId || permissions.isOwner) return null
  const name = task.poster?.profile?.name?.trim() || t.details.ownerFallback

  // The avatar is the row's icon: the group's heading says "Posted by".
  return (
    <Link
      href={publicProfilePath(posterId, { excludeTaskId: task.id })}
      aria-label={formatMessage(t.details.viewProfile, { name })}
      display="inline-flex"
      alignItems="center"
      alignSelf="flex-start"
      gap={3}
      minW={0}
      maxW="full"
      fontSize="sm"
      fontWeight={500}
      data-fact="postedBy"
    >
      <Avatar
        size="xs"
        name={name}
        src={task.poster?.profile?.avatarUrl?.trim() || undefined}
      />
      <Text as="span" truncate>
        {name}
      </Text>
    </Link>
  )
}

export function DescriptionFact() {
  const { task, seed } = useTaskDetail()
  const text = (task ?? seed)?.description?.trim()
  if (task && !text) return null

  return (
    <Box data-fact="description">
      {text ? (
        <Description text={text} />
      ) : (
        <Stack gap={2}>
          <LineSkeleton width="90%" />
          <LineSkeleton width="70%" />
        </Stack>
      )}
    </Box>
  )
}

/** Square thumbnails under the description; no title. Each opens full screen. */
export function PhotosFact() {
  const { task, seed } = useTaskDetail()
  const t = useI11n(bag)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const seedImage = seed?.thumbnailSrc?.trim()
  const images = task
    ? task.images.filter((src): src is string => Boolean(src?.trim()))
    : seedImage
      ? [seedImage]
      : []
  if (images.length === 0) return null
  const title = (task ?? seed)?.title?.trim() || t.fallbackTask
  const photos = images.map((src, index) => ({
    src,
    alt: formatMessage(t.details.photoAlt, { title, n: index + 1 }),
  }))

  return (
    <Wrap gap={2} data-fact="photos">
      {photos.map((photo, index) => (
        <PhotoButton
          key={photo.src}
          type="button"
          onClick={() => setPreviewIndex(index)}
          boxSize={{ base: '84px', md: '96px' }}
          borderRadius="lg"
          overflow="hidden"
          borderWidth="1px"
          borderColor="border.default"
          bg="bg.subtle"
          flexShrink={0}
          cursor="zoom-in"
          _hover={{ opacity: 0.85 }}
          _focusVisible={sdlFocusRing}
        >
          <Image
            src={photo.src}
            alt={photo.alt}
            w="full"
            h="full"
            objectFit="cover"
          />
        </PhotoButton>
      ))}
      <ImagePreview
        items={photos}
        index={previewIndex}
        onIndexChange={setPreviewIndex}
        onClose={() => setPreviewIndex(null)}
      />
    </Wrap>
  )
}
