'use client'

import { Heading, Skeleton, Stack, Text } from '@chakra-ui/react'
import {
  type ComponentType,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { LuPencil } from 'react-icons/lu'

import { clockTime } from '@/app/(messages)/messages/helpers/messagesFormat'
import {
  type TaskMoment,
  postedMomentStorage,
  takeTaskMoment,
  taskMomentPlaysOn,
} from '@/app/(task)/helpers/postedMoment/postedMoment'

import { taskBudgetCustomUnit } from '@/app/(task)/helpers/taskBudget/taskBudget'
import { taskPaymentMethods } from '@/app/(task)/helpers/taskPayment/taskPayment'
import { useI11n } from '@/i18n/useI11n'
import { TASK_ORDER_SECTION_ID } from '@/utils/orderHelpers'
import { formatBudgetAmount } from '@/utils/price'
import {
  Card,
  IconButton,
  Link,
  SuccessTick,
  Timeline,
  TimelineGroup,
  momentSettleCss,
} from '@ui'

import { useTaskDetail } from '../../context/TaskDetailProvider'
import { bookingFigure } from '../../helpers/bookingProgress'
import { orderReviewsOpen } from '../../helpers/reviewEligibility'
import { TASK_DETAIL_SECTION_CARD } from '../../helpers/taskDetailLayout'
import { taskDetailCategoryChips } from '../../helpers/taskDetailMetaTags'
import { orderCounterpart } from '../../helpers/taskDetailUtils'
import bag from '../../i11n.json'
import {
  TASK_DETAIL_VIEWS,
  type TaskDetailViewConfig,
  type TaskSummaryFact,
  liveQuoteCount,
} from '../../views'
import {
  reopenSubline,
  resolveSummaryCopy,
  summaryBudgetType,
  summaryWords,
} from '../../views/resolveSummaryCopy'
import { RequestFact } from './facts/BookingActionFacts'
import {
  AgreedPriceFact,
  OtherPartyFact,
  RecordFact,
  ReviewsFact,
} from './facts/BookingFacts'
import { BookingProgressFact } from './facts/BookingProgressFact'
import { InvoiceFact } from './facts/InvoiceFact'
import {
  BookedTimeFact,
  BudgetFact,
  CategoriesFact,
  DescriptionFact,
  LocationFact,
  MyQuoteFact,
  PaymentFact,
  PhotosFact,
  PostedByFact,
  PreferredTimeFact,
  useDateLocale,
} from './facts/TaskFacts'
import {
  SUMMARY_EDITABLE_GROUPS,
  type TaskSummaryFactState,
  type TaskSummaryGroupKey,
  summaryFactShown,
  taskSummaryLayout,
} from './summaryGroups'

/** The invoice, without its total while that leads the card (FE-682). */
function SummaryInvoiceFact() {
  const { myOrder } = useTaskDetail()
  return <InvoiceFact total={bookingFigure(myOrder) !== 'invoiceTotal'} />
}

const SUMMARY_FACTS: Record<TaskSummaryFact, ComponentType> = {
  budget: BudgetFact,
  payment: PaymentFact,
  myQuote: MyQuoteFact,
  preferredTime: PreferredTimeFact,
  progress: BookingProgressFact,
  bookedTime: BookedTimeFact,
  location: LocationFact,
  categories: CategoriesFact,
  postedBy: PostedByFact,
  otherParty: OtherPartyFact,
  agreedPrice: AgreedPriceFact,
  invoice: SummaryInvoiceFact,
  description: DescriptionFact,
  photos: PhotosFact,
  request: RequestFact,
  record: RecordFact,
  reviews: ReviewsFact,
}

type Copy = (typeof bag)['en']

/** Each group's heading. The people group is named for the other side. */
function groupHeading(
  key: TaskSummaryGroupKey,
  t: Copy,
  isOwner: boolean,
): string {
  switch (key) {
    case 'location':
      return t.details.location
    case 'task':
      return t.details.task
    case 'postedBy':
      return t.details.postedBy
    case 'otherParty':
      return isOwner ? t.booking.yourWorker : t.cta.yourCustomer
    case 'when':
      return t.details.when
    case 'schedule':
      return t.booking.schedule
    case 'budget':
      return t.details.budget
    case 'payment':
      return t.details.payment
    case 'quote':
      return t.cta.yourQuote
    case 'price':
      return t.quotes.agreedPrice
    case 'invoice':
      return t.invoice.heading
    case 'record':
      return t.order.timeline
    case 'reviews':
      return t.reviews.heading
  }
}

/** What each fact has to show, read once for the whole card (`summaryFactShown`). */
function useSummaryFactState(): TaskSummaryFactState {
  const { task, seed, myOrder, myQuote, permissions } = useTaskDetail()
  return {
    loaded: Boolean(task),
    hasOrder: Boolean(myOrder),
    hasInvoice: Boolean(myOrder?.invoice),
    leadFigure: bookingFigure(myOrder),
    reviewsOpen: orderReviewsOpen(myOrder),
    hasMyQuote: Boolean(task && myQuote?.price),
    hasPayment: taskPaymentMethods(task).length > 0,
    hasCategories: task ? taskDetailCategoryChips(task).length > 0 : false,
    hasDescription: Boolean((task ?? seed)?.description?.trim()),
    hasPhotos: task
      ? task.images.some((src) => Boolean(src?.trim()))
      : Boolean(seed?.thumbnailSrc?.trim()),
    hasPoster: Boolean(task?.poster?.id?.trim() && !permissions.isOwner),
  }
}

/**
 * The pencil at a group's heading: the poster's way into Edit task, while the
 * task can be edited (open and not suspended). 44 to tap; it overhangs the
 * 24px heading row, and its icon ends on the card's edge. It lies over what
 * comes after it, whose own touch areas (the category chips) reach up as far.
 */
function EditGroupLink({ taskId, label }: { taskId: string; label: string }) {
  return (
    <IconButton
      asChild
      aria-label={label}
      variant="ghost"
      size="sm"
      color="text.muted"
      my="-10px"
      mr="-14px"
      zIndex={1}
      data-edit-group
    >
      <Link href={`/tasks/${taskId}/edit`}>
        <LuPencil size={16} aria-hidden />
      </Link>
    </IconButton>
  )
}

/**
 * The view's headline and sub-line, with counts and names filled in. When the
 * owner can reopen the task (BE-113) the sub-line points at Reopen task, not
 * Repost. While the worker is on the way (FE-718) they say so, with the time
 * by the reader's own clock, as the booked time is. Messages' pins read the
 * same.
 */
export function useSummaryLines(config: TaskDetailViewConfig) {
  const { task, myOrder, permissions } = useTaskDetail()
  const t = useI11n(bag)
  const locale = useDateLocale()
  if (!task) return { headline: null, subline: null }

  const onTheWay = myOrder?.onTheWay
  const words = summaryWords(config, Boolean(onTheWay))
  const amount = task.budget ? formatBudgetAmount(task.budget, '') : ''
  const params = {
    count: liveQuoteCount(task.quotes),
    budgetType: summaryBudgetType(task.budget),
    amount,
    unit: taskBudgetCustomUnit(task.budget) ?? '',
    name: myOrder
      ? orderCounterpart(task, myOrder, permissions.isOwner, t).name
      : '',
    time: onTheWay?.dueAt ? clockTime(onTheWay.dueAt, locale) : '',
  }
  const subline = reopenSubline(words.subline, permissions.canReopen)
  return {
    headline: resolveSummaryCopy(words.headline, params, t.summary),
    subline: resolveSummaryCopy(subline, params, t.summary),
  }
}

/**
 * What was just done on this task, once (`postedMoment`): posted, a quote
 * sent or accepted, a review left. Read before the first paint, so the block
 * never shows its everyday words first; and again when the view changes,
 * since accepting a quote happens on this page. It plays only on the view its
 * action ends on, and is over once the page moves on from it.
 */
function useTaskMoment(
  taskId: string | undefined,
  view: string,
): TaskMoment | null {
  const [moment, setMoment] = useState<TaskMoment | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new view may carry a new moment
  useLayoutEffect(() => {
    if (!taskId) return
    const taken = takeTaskMoment(postedMomentStorage(), taskId)
    if (taken) setMoment(taken)
  }, [taskId, view])
  const playing = moment !== null && taskMomentPlaysOn(moment, view)
  // Its view has come and gone: it does not play again if the page returns.
  const seen = useRef(false)
  useEffect(() => {
    if (playing) seen.current = true
    else if (seen.current) {
      seen.current = false
      setMoment(null)
    }
  }, [playing])
  return playing ? moment : null
}

/**
 * Task summary (FE-274): a headline, one sub-line saying what to do next,
 * then the facts that matter. (The status badge was its eyebrow until 22 Nov:
 * it follows the page's title now.) The view is worked out by
 * `getTaskDetailView`; this only renders its config. A card on web; flush on
 * phones and tablets. The main button and Help & actions sit outside it.
 *
 * The facts are headed groups down a left line (FE-638, Ryan 2 Dec):
 * Location, Task, Posted by, When, Budget on an open task; Your worker or Your
 * customer, Schedule and Agreed price once booked. `taskSummaryLayout` sorts
 * the view's facts into them, in the view's order, and leaves out a group with
 * nothing to show. A pending request stays under the headline, and so does
 * how far a booking has got: its one large figure over the stage bar
 * (FE-682). The poster gets a pencil on the groups Edit task changes, while
 * the task can be edited.
 *
 * On the owner's open task with quotes the quotes come first (FE-682), and
 * this card is headed "Your task" under them.
 *
 * After posting the task, sending a quote, accepting one or leaving a review
 * (Ryan 22 Nov), the block plays the moment once: it settles in and a tick
 * draws over the headline. A just-posted task keeps its everyday headline
 * ("Your task is live - reaching workers"). A changed quote uses "Quote
 * updated", a review "Review sent" or "Review saved", for that first view. The block is the confirmation, so
 * there is no pop-up as well; later visits read as usual.
 */
export function TaskSummary() {
  const { view, jobActionError, task, permissions } = useTaskDetail()
  const config = TASK_DETAIL_VIEWS[view]
  const lines = useSummaryLines(config)
  const t = useI11n(bag)
  const factState = useSummaryFactState()
  const layout = taskSummaryLayout(config.facts, (fact) =>
    summaryFactShown(fact, factState),
  )
  const editLabels: Partial<Record<TaskSummaryGroupKey, string>> = {
    location: t.details.editLocation,
    task: t.details.editTask,
    when: t.details.editWhen,
    budget: t.details.editBudget,
  }
  const moment = useTaskMoment(task?.id, view)
  // A sent or accepted quote: the block already says it ("Quote sent",
  // "Worker booked"), so only the tick and the settle are added.
  const momentHeadline =
    moment === 'quoteUpdated'
      ? t.summary.quoteUpdatedHeadline
      : moment === 'reviewSent'
        ? t.summary.reviewSentHeadline
        : moment === 'reviewSaved'
          ? t.summary.reviewSavedHeadline
          : null
  const headline =
    momentHeadline && lines.headline ? momentHeadline : lines.headline
  const playing = moment !== null && Boolean(headline)
  const subline = lines.subline

  return (
    <Card
      {...TASK_DETAIL_SECTION_CARD}
      id={TASK_ORDER_SECTION_ID}
      scrollMarginTop="140px"
      aria-busy={headline ? undefined : true}
      header={
        <Stack
          // A new key once the words are in: the moment plays on them, not on
          // the placeholders.
          key={playing ? 'moment' : 'summary'}
          data-task-moment={playing ? moment : undefined}
          gap={1.5}
          align="flex-start"
          aria-live="polite"
          transformOrigin="left center"
          css={playing ? momentSettleCss : undefined}
        >
          {/* The status pill follows the page's title now (22 Nov); the
              moment's tick still draws here, over the headline. */}
          {playing ? <SuccessTick /> : null}
          {headline ? (
            <Heading
              as="h2"
              fontSize="lg"
              fontWeight={500}
              letterSpacing="-0.01em"
              lineHeight="short"
              color="text.default"
            >
              {headline}
            </Heading>
          ) : (
            <Skeleton h="28px" w="60%" borderRadius="md" />
          )}
          {subline ? (
            <Text fontSize="sm" color="text.muted" lineHeight="short">
              {subline}
            </Text>
          ) : headline ? null : (
            <Skeleton h="20px" w="85%" borderRadius="md" />
          )}
        </Stack>
      }
    >
      {jobActionError ? (
        <Text fontSize="sm" color="status.danger.fg" role="alert">
          {jobActionError}
        </Text>
      ) : null}
      {layout.lead.map((fact) => {
        const Fact = SUMMARY_FACTS[fact]
        return <Fact key={fact} />
      })}
      <Timeline>
        {layout.groups.map((group) => {
          const editLabel =
            task &&
            permissions.canEditTask &&
            SUMMARY_EDITABLE_GROUPS.includes(group.key)
              ? editLabels[group.key]
              : undefined
          return (
            <TimelineGroup
              key={group.key}
              heading={groupHeading(group.key, t, permissions.isOwner)}
              action={
                task && editLabel ? (
                  <EditGroupLink taskId={task.id} label={editLabel} />
                ) : undefined
              }
            >
              <Stack gap={2} pt={1} data-group={group.key}>
                {group.facts.map((fact) => {
                  const Fact = SUMMARY_FACTS[fact]
                  return <Fact key={fact} />
                })}
              </Stack>
            </TimelineGroup>
          )
        })}
      </Timeline>
    </Card>
  )
}
