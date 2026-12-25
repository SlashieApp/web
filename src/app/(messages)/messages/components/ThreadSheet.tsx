'use client'

import {
  Box,
  type BoxProps,
  HStack,
  Stack,
  Text,
  chakra,
} from '@chakra-ui/react'
import type { ThreadFieldsFragment } from '@codegen/schema'
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { LuCalendar, LuChevronRight } from 'react-icons/lu'

import { useUserStore } from '@/app/(auth)/store/user'
import {
  paymentMethodsLine,
  taskPaymentBag,
} from '@/app/(task)/helpers/taskPayment/taskPayment'
import { InvoiceActions } from '@/app/(task)/tasks/[slug]/components/invoice/InvoiceActions'
import {
  OrderCancelDialog,
  OrderRescheduleDialog,
  useOrderRequestOptions,
} from '@/app/(task)/tasks/[slug]/components/overview/OrderRequestDialogs'
import { InvoiceFact } from '@/app/(task)/tasks/[slug]/components/summary/facts/InvoiceFact'
import { useDateLocale } from '@/app/(task)/tasks/[slug]/components/summary/facts/TaskFacts'
import { TaskStatusPill } from '@/app/(task)/tasks/[slug]/components/ui/TaskStatusPill'
import { useTaskDetail } from '@/app/(task)/tasks/[slug]/context/TaskDetailProvider'
import { invoiceActions } from '@/app/(task)/tasks/[slug]/helpers/invoiceActions'
import { orderCounterpart } from '@/app/(task)/tasks/[slug]/helpers/taskDetailUtils'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { TASK_DETAIL_VIEWS } from '@/app/(task)/tasks/[slug]/views'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { TOUCH_MQ } from '@/theme/breakpoints'
import { minHitArea, sdlFigure, sdlFocusRing } from '@/theme/styles'
import { formatOrderAgreedPrice } from '@/utils/orderHelpers'
import { formatTimeSlotLabel } from '@/utils/timeSlots'
import { Avatar, Button, Drawer } from '@ui'

import { SHORT_THREAD } from '../helpers/messagesFrame'
import bag from '../i11n.json'
import { BOTTOM_PIN_VIEWS } from '../views'
import {
  type ThreadNeed,
  ThreadNeedsYou,
  useThreadNeed,
} from './ThreadBottomPin'
import { QuoteSheetBody } from './ThreadQuote'
import {
  ThreadSheetContext,
  type ThreadSheetControls,
  type ThreadSheetTarget,
  useThreadSheet,
} from './ThreadSheetContext'
import { SheetActions, SheetSection } from './ThreadSheetParts'

const CardButton = chakra('button')

/** Where the composer's text box is, to hand it focus (`ThreadView`). */
export const THREAD_COMPOSER_ATTR = 'data-thread-composer'

/** The booking as a card shows it: who, the agreed price, when, how to pay. */
function useBookingSummary() {
  const { task, myOrder, permissions } = useTaskDetail()
  const taskCopy = useI11n(taskBag)
  const paymentCopy = useI11n(taskPaymentBag)
  const locale = useDateLocale()
  if (!task || !myOrder) return null
  const person = orderCounterpart(task, myOrder, permissions.isOwner, taskCopy)
  return {
    name: person.name,
    avatarUrl: person.avatarUrl,
    price: formatOrderAgreedPrice(myOrder),
    time: formatTimeSlotLabel(
      { start: myOrder.bookedStart, end: myOrder.bookedEnd },
      locale,
    ),
    // Every method the poster accepted when the booking was made (FE-599).
    payment: paymentMethodsLine(myOrder.snapshot, paymentCopy),
  }
}

/**
 * "Needs you" and the headline, in the warning colour, with a chevron unless
 * the row it sits in has one (the booked pin's).
 */
export function NeedsLine({
  need,
  chevron = true,
}: {
  need: Pick<ThreadNeed, 'headline'>
  chevron?: boolean
}) {
  const t = useI11n(bag)
  return (
    <HStack gap={2} align="center">
      <Box
        as="span"
        aria-hidden
        boxSize="8px"
        flexShrink={0}
        borderRadius="full"
        bg="status.warning.solid"
      />
      <Text
        flex={1}
        minW={0}
        fontSize="sm"
        lineClamp={2}
        css={{ [SHORT_THREAD]: { lineClamp: 1 } }}
      >
        <Text as="span" fontWeight={500} color="status.warning.fg">
          {t.pin.needsYou}
        </Text>
        {' · '}
        {need.headline}
      </Text>
      {chevron ? <PinChevron /> : null}
    </HStack>
  )
}

function PinChevron() {
  return (
    <Box
      as="span"
      display="inline-flex"
      flexShrink={0}
      color="text.subtle"
      aria-hidden
    >
      <LuChevronRight size={16} />
    </Box>
  )
}

/**
 * What the booked pin says: `when` (the status, the day and time) over `need`.
 * In a short thread they are one line (FE-753): the day is cut before "Needs
 * you" is, and `need` takes the room that is left. The whole of it is in the
 * sheet, and in the band's name.
 */
export function BookingPinLines({
  when,
  need,
}: {
  when: ReactNode
  need: ReactNode
}) {
  return (
    <Stack
      gap={1.5}
      flex={1}
      minW={0}
      css={{
        [SHORT_THREAD]: { flexDirection: 'row', alignItems: 'center', gap: 3 },
      }}
    >
      <HStack
        columnGap={2}
        rowGap={1}
        flexWrap="wrap"
        css={{ [SHORT_THREAD]: { flexWrap: 'nowrap', minWidth: 0 } }}
      >
        {when}
      </HStack>
      {need ? (
        <Box css={{ [SHORT_THREAD]: { flex: '1 0 7rem', minWidth: 0 } }}>
          {need}
        </Box>
      ) : null}
    </Stack>
  )
}

/** The band is a button: 44 to tap on touch, also in a short thread. */
export const PIN_BAND_MIN_H = {
  [`@media ${TOUCH_MQ}`]: { minHeight: `${minHitArea}px` },
} as const

/**
 * The top pin as one flat band (FE-567): no card inside it. When it opens the
 * sheet the whole band is the button, with a hover fill and the focus ring.
 */
const PIN_BAND_BUTTON = {
  display: 'block',
  w: 'full',
  textAlign: 'start',
  bg: 'transparent',
  cursor: 'pointer',
  css: {
    touchAction: 'manipulation',
    _hover: { bg: 'bg.subtle' },
    '&:focus-visible': { ...sdlFocusRing, outlineOffset: '-2px' },
    ...PIN_BAND_MIN_H,
  },
} as const

/**
 * The booked pin under the thread's header (FE-543, flat since FE-567): the
 * status pill and when the job is, then, when something needs the viewer, a
 * "Needs you" line with what it is. Nothing the header or the thread already
 * shows (who, the price). The whole band opens the booking in the thread's
 * sheet: what needs them, the invoice, Reschedule and Cancel booking. The pin
 * draws the band and its padding; this is the row inside it.
 */
export function ThreadBookingPin({
  attention,
  pill,
  padding,
}: {
  attention: ThreadFieldsFragment['attention']
  /** The task's status pill (Booked), from the pin. */
  pill: ReactNode
  /** The band's padding, from the pin. */
  padding: Pick<BoxProps, 'px' | 'py' | 'css'>
}) {
  const t = useI11n(bag)
  const sheet = useThreadSheet()
  const need = useThreadNeed(attention)
  const summary = useBookingSummary()
  if (!summary) return null
  const label = need
    ? formatMessage(t.sheet.openBookingNeeds, {
        name: summary.name,
        need: need.headline,
      })
    : formatMessage(t.sheet.openBooking, { name: summary.name })
  const row = (
    <HStack gap={3} align="center">
      <BookingPinLines
        when={
          <>
            {pill}
            <HStack gap={1.5} fontSize="sm" fontWeight={500} minW={0}>
              <Box
                as="span"
                display="inline-flex"
                flexShrink={0}
                color="text.muted"
              >
                <LuCalendar size={14} aria-hidden />
              </Box>
              <Text
                as="span"
                css={{ [SHORT_THREAD]: { display: 'block', truncate: true } }}
              >
                {summary.time}
              </Text>
            </HStack>
          </>
        }
        need={need ? <NeedsLine need={need} chevron={false} /> : null}
      />
      {sheet ? <PinChevron /> : null}
    </HStack>
  )
  if (!sheet) {
    return (
      <Box data-thread-booking="" {...padding}>
        {row}
      </Box>
    )
  }
  return (
    <CardButton
      type="button"
      data-thread-booking=""
      data-needs={need?.name}
      aria-label={label}
      onClick={() => sheet.open({ kind: 'booking' })}
      {...PIN_BAND_BUTTON}
      {...padding}
      css={[PIN_BAND_BUTTON.css, padding.css]}
    >
      {row}
    </CardButton>
  )
}

/**
 * Before a booking, what needs the viewer (an invitation to quote) as one
 * plain line under the top pin's status, no box (FE-567); it opens the sheet
 * with its answers.
 */
export function ThreadNeedsButton({
  attention,
}: {
  attention: ThreadFieldsFragment['attention']
}) {
  const t = useI11n(bag)
  const sheet = useThreadSheet()
  const need = useThreadNeed(attention)
  if (!need || !sheet) return null
  return (
    <CardButton
      type="button"
      data-thread-needs={need.name}
      aria-label={formatMessage(t.sheet.openNeeds, { need: need.headline })}
      onClick={() => sheet.open({ kind: 'needs' })}
      {...PIN_BAND_BUTTON}
      minH="44px"
      borderRadius="md"
    >
      <NeedsLine need={need} />
    </CardButton>
  )
}

/**
 * The booking drawer (FE-543; laid out like the quote drawer since FE-569):
 * the other person, the status and the agreed price, then When, Payment and
 * the invoice once there is one (FE-641), what needs the viewer if anything,
 * and every action at the foot at full width: the main one first (the answer
 * to their request, or the invoice's: Send invoice, Mark as paid, Dispute
 * invoice), then "I’m on my way" while the worker can say it (FE-718),
 * Reschedule and Cancel booking, which reads "Ask to cancel" once the booked
 * time has started. No Message: the drawer is over the conversation already.
 */
function BookingSheetBody({
  attention,
  onClose,
}: {
  attention: ThreadFieldsFragment['attention']
  onClose: () => void
}) {
  const taskCopy = useI11n(taskBag)
  const {
    orderActionPending,
    jobActionError,
    orderClose,
    permissions,
    view,
    myOrder,
    setOnTheWayOpen,
  } = useTaskDetail()
  const need = useThreadNeed(attention)
  const summary = useBookingSummary()
  const options = useOrderRequestOptions()
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const pill = TASK_DETAIL_VIEWS[view].pill

  // An order action that went through (no error) closes the sheet.
  const pending = useRef(orderActionPending)
  useEffect(() => {
    if (pending.current && !orderActionPending && !jobActionError) onClose()
    pending.current = orderActionPending
  }, [orderActionPending, jobActionError, onClose])

  if (!summary) return null
  // The invoice's buttons sit with what needs the viewer when that is the
  // invoice; otherwise they lead the booking's own actions.
  const invoiceInNeed = need
    ? BOTTOM_PIN_VIEWS[need.name].controls === 'invoice'
    : false
  const hasInvoiceActions =
    invoiceActions(myOrder, !permissions.isFrozen).length > 0

  const bookingActions = (
    <>
      {hasInvoiceActions && !invoiceInNeed ? <InvoiceActions full /> : null}
      {permissions.canMarkOnTheWay ? (
        <Button
          type="button"
          size="form"
          w="full"
          // One green button: from the start of the job it is Send invoice.
          variant={hasInvoiceActions ? 'secondary' : 'primary'}
          onClick={() => setOnTheWayOpen(true)}
        >
          {taskCopy.onTheWay.action}
        </Button>
      ) : null}
      {options?.canReschedule ? (
        <Button
          type="button"
          size="form"
          w="full"
          variant="secondary"
          onClick={() => setRescheduleOpen(true)}
        >
          {taskCopy.requests.reschedule}
        </Button>
      ) : null}
      {options?.canCancel ? (
        <Button
          type="button"
          size="form"
          w="full"
          variant="secondary"
          color="status.danger.fg"
          onClick={() => setCancelOpen(true)}
        >
          {orderClose?.started
            ? taskCopy.requests.askToCancel
            : taskCopy.requests.cancelBooking}
        </Button>
      ) : null}
    </>
  )

  return (
    <Stack gap={5} pb={2} data-booking-sheet="">
      <HStack gap={3} align="center">
        <Avatar
          size="lg"
          name={summary.name}
          src={summary.avatarUrl ?? undefined}
        />
        <Stack gap={1} flex={1} minW={0} align="flex-start">
          <Text
            fontSize="15px"
            lineHeight="20px"
            fontWeight={500}
            letterSpacing="-0.01em"
            lineClamp={2}
            overflowWrap="anywhere"
            maxW="full"
          >
            {summary.name}
          </Text>
          {pill ? <TaskStatusPill status={pill} size="sm" /> : null}
        </Stack>
        <Text
          as="span"
          flexShrink={0}
          fontSize="22px"
          lineHeight="28px"
          color="text.default"
          {...sdlFigure}
        >
          {summary.price}
        </Text>
      </HStack>
      <SheetSection label={taskCopy.details.when}>
        <Text fontSize="sm">{summary.time}</Text>
      </SheetSection>
      {summary.payment ? (
        <SheetSection label={taskCopy.details.payment}>
          <Text fontSize="sm">{summary.payment}</Text>
        </SheetSection>
      ) : null}
      {myOrder?.invoice ? (
        <SheetSection label={taskCopy.invoice.heading}>
          <InvoiceFact actions={false} />
        </SheetSection>
      ) : null}
      {need ? (
        <ThreadNeedsYou need={need} actions={bookingActions} />
      ) : (
        <SheetActions>{bookingActions}</SheetActions>
      )}
      {options ? (
        <>
          <OrderRescheduleDialog
            open={rescheduleOpen}
            onOpenChange={setRescheduleOpen}
            counterpartName={options.counterpartName}
          />
          <OrderCancelDialog
            open={cancelOpen}
            onOpenChange={setCancelOpen}
            counterpartName={options.counterpartName}
          />
        </>
      ) : null}
    </Stack>
  )
}

/** Before a booking: what needs the viewer, with its answers. */
function NeedsSheetBody({
  attention,
}: {
  attention: ThreadFieldsFragment['attention']
}) {
  const need = useThreadNeed(attention)
  if (!need) return null
  return (
    <Stack gap={5} pb={2}>
      <ThreadNeedsYou need={need} />
    </Stack>
  )
}

/**
 * The thread's sheet (FE-543): a bottom sheet that rises from the foot of the
 * conversation (the `@ui` Drawer, placed in `container`), over the composer,
 * with the detail and the actions of what was tapped: a quote, the booking,
 * or what needs the viewer. It closes with its X, the scrim, Escape or a
 * drag, and on its own once an action goes through. Renders inside the
 * thread's `TaskDetailProvider`.
 */
export function ThreadSheetProvider({
  container,
  attention,
  locale,
  children,
}: {
  container: RefObject<HTMLElement | null>
  attention: ThreadFieldsFragment['attention']
  locale: string
  children: ReactNode
}) {
  const t = useI11n(bag)
  const meId = useUserStore((s) => s.me?.id ?? null)
  const [target, setTarget] = useState<ThreadSheetTarget | null>(null)
  const [open, setOpen] = useState(false)
  const need = useThreadNeed(attention)
  const requestPending =
    need != null && BOTTOM_PIN_VIEWS[need.name].controls === 'request'
  const invitationPending =
    need != null && BOTTOM_PIN_VIEWS[need.name].controls === 'invitation'
  const controls = useMemo<ThreadSheetControls>(
    () => ({
      open: (next) => {
        setTarget(next)
        setOpen(true)
      },
      close: () => setOpen(false),
      requestPending,
      invitationPending,
    }),
    [requestPending, invitationPending],
  )
  const close = controls.close

  let title = t.sheet.needsTitle
  let body: ReactNode = null
  if (target?.kind === 'booking') {
    title = t.sheet.bookingTitle
    body = <BookingSheetBody attention={attention} onClose={close} />
  } else if (target?.kind === 'quote') {
    const name =
      target.quote.worker?.profile.name?.trim() || t.quote.workerFallback
    title =
      meId != null && target.quote.workerUserId === meId
        ? t.sheet.myQuoteTitle
        : formatMessage(t.sheet.quoteTitle, { name })
    body = (
      <QuoteSheetBody quote={target.quote} locale={locale} onDone={close} />
    )
  } else if (target?.kind === 'needs') {
    body = <NeedsSheetBody attention={attention} />
  }

  return (
    <ThreadSheetContext.Provider value={controls}>
      {children}
      {target ? (
        <Drawer
          open={open}
          onOpenChange={setOpen}
          title={title}
          placement="bottom"
          container={container}
        >
          {body}
        </Drawer>
      ) : null}
    </ThreadSheetContext.Provider>
  )
}
