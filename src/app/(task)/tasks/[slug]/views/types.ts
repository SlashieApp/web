import type { TaskStatusValue } from '../components/ui/TaskStatusPill'
import type bag from '../i11n.json'

/**
 * Every situation task detail can be in, from the viewer's side. Worked out
 * in one place (`getTaskDetailView`); each name has one config file here.
 */
export type TaskDetailViewName =
  | 'loading'
  // Owner
  | 'owner.open.noQuotes'
  | 'owner.open.quotes'
  | 'owner.booked.beforeStart'
  | 'owner.booked.ready'
  | 'owner.booked.invoiceSent'
  | 'owner.booked.invoiceDisputed'
  | 'owner.booked.rescheduleByMe'
  | 'owner.booked.rescheduleByThem'
  | 'owner.booked.cancelByMe'
  | 'owner.booked.cancelByThem'
  | 'owner.completed'
  | 'owner.bookingCancelled'
  | 'owner.cancelled'
  // Booked worker
  | 'worker.booked.beforeStart'
  | 'worker.booked.setOff'
  | 'worker.booked.onTheWay'
  | 'worker.booked.ready'
  | 'worker.booked.invoiceSent'
  | 'worker.booked.invoiceDisputed'
  | 'worker.booked.rescheduleByMe'
  | 'worker.booked.rescheduleByThem'
  | 'worker.booked.cancelByMe'
  | 'worker.booked.cancelByThem'
  | 'worker.completed'
  | 'worker.bookingCancelled'
  // Worker not on the booking
  | 'worker.open.notQuoted'
  | 'worker.open.quoted'
  | 'worker.open.closed'
  | 'worker.bookedByOther'
  | 'worker.completedByOther'
  | 'worker.otherBookingEnded'
  // Everyone else
  | 'customer.open'
  | 'guest.open'
  | 'visitor.awarded'
  | 'visitor.completed'
  | 'visitor.cancelled'

/** Facts the summary can show, in the order a view lists them. */
export type TaskSummaryFact =
  /** Budget amount, type and payment method. */
  | 'budget'
  /** Payment method only (the amount is already in the headline). */
  | 'payment'
  /** The viewer's pending quote against the budget, with their times. */
  | 'myQuote'
  /** The task's preferred time, with a countdown when close. */
  | 'preferredTime'
  /**
   * How far the booking has got (FE-682): its one large figure, the booked
   * time and then the invoice total once it is sent, over the four stages.
   */
  | 'progress'
  /**
   * The booked slot, with a countdown before it starts. Left out while
   * `progress` leads with it.
   */
  | 'bookedTime'
  /** "Near {town}" with the info icon, or the exact address for the parties. */
  | 'location'
  | 'categories'
  | 'postedBy'
  /** Your worker / Your customer: name, phone, email. */
  | 'otherParty'
  /** Agreed total and payment method. */
  | 'agreedPrice'
  /**
   * The worker's invoice (FE-641): total, payment methods, note, its state
   * (sent, disputed, paid), and what this viewer can do with it.
   */
  | 'invoice'
  | 'description'
  /** Task photos as thumbnails, under the description. */
  | 'photos'
  /** A pending reschedule or cancellation; the other side's answer buttons. */
  | 'request'
  /** The booking record: timeline and closed date. */
  | 'record'
  | 'reviews'

/** Booking actions the view adds to the Help & actions card. */
export type TaskDetailAction =
  /**
   * The booked worker says they have set off (FE-718). Here from the start of
   * the job, when Send invoice is the main button; before it, it is the main
   * button itself.
   */
  | 'onMyWay'
  | 'reschedule'
  | 'cancelBooking'
  /** Withdraw the viewer's own pending reschedule or cancellation. */
  | 'withdrawRequest'
  /** Report the other person on the booking: always open to the customer once the job time has started. */
  | 'reportOtherParty'
  /** Withdraw the viewer's own pending quote, once someone else is booked (BE-116). */
  | 'withdrawQuote'

/** The one main button for the view (the page CTA). */
export type TaskDetailPrimaryAction =
  | 'preview'
  /**
   * In place of Preview for an owner with Slashie Pro, on an open task
   * (FE-603; `withFindWorker`). No view names it: the provider swaps it in.
   */
  | 'findWorker'
  /**
   * Go to the quotes on this page (FE-682, Ryan 22 Dec 2026): the owner's
   * button from the first live quote until they book. Preview and Find worker
   * are in the options menu meanwhile (`displacedMainActions`).
   */
  | 'compareQuotes'
  | 'sendQuote'
  | 'editQuote'
  | 'becomeWorker'
  | 'signInToQuote'
  | 'message'
  /** The booked worker says they have set off, before the start (FE-718). */
  | 'onMyWay'
  /** The booked worker sends their invoice, or a corrected one (FE-641). */
  | 'sendInvoice'
  /** The booked worker marks their invoice paid, which completes the booking. */
  | 'markPaid'
  /** Review, then Get receipt once the viewer has reviewed. */
  | 'review'
  | 'repost'
  /** Reopen a cancelled task for quotes, after a confirm (BE-108). */
  | 'reopen'
  | 'browseTasks'

export type TaskSummaryCopyKey = keyof (typeof bag)['en']['summary']

/**
 * A headline or sub-line: one copy key, or a plain choice resolved by
 * `resolveSummaryCopy` (live quote count, the budget type, or whether the
 * worker on the way gave a time).
 */
export type TaskSummaryCopy =
  | TaskSummaryCopyKey
  | {
      byCount: {
        zero: TaskSummaryCopyKey
        one: TaskSummaryCopyKey
        other: TaskSummaryCopyKey
      }
    }
  | {
      byBudget: {
        fixed: TaskSummaryCopyKey
        hourly: TaskSummaryCopyKey
        daily: TaskSummaryCopyKey
        weekly: TaskSummaryCopyKey
        visit: TaskSummaryCopyKey
        item: TaskSummaryCopyKey
        custom: TaskSummaryCopyKey
        none: TaskSummaryCopyKey
      }
    }
  | {
      byDue: {
        time: TaskSummaryCopyKey
        none: TaskSummaryCopyKey
      }
    }

/** What one viewer sees in one situation. */
export type TaskDetailViewConfig = {
  /** Null while loading (a skeleton). */
  pill: TaskStatusValue | null
  headline: TaskSummaryCopy | null
  subline: TaskSummaryCopy | null
  /**
   * The customer's headline and sub-line in their place while the worker is on
   * the way (`Order.onTheWay`, FE-718), before the booked start or after it.
   * Only the words: the facts, the actions and the main button stay this
   * view's own. The worker's are views of their own.
   */
  onTheWay?: { headline: TaskSummaryCopy; subline: TaskSummaryCopy }
  facts: readonly TaskSummaryFact[]
  /**
   * What comes right under the title, before the summary (FE-682). Only the
   * owner's open task with a live quote has one: what they came for.
   */
  lead?: 'quotes'
  primaryAction: TaskDetailPrimaryAction | null
  /** Booking actions in Help & actions, before the task-level ones. */
  actions?: readonly TaskDetailAction[]
}

/**
 * The notice card above the summary while a suspension freezes the task or
 * the booking (BE-108). Worked out in one place (`getTaskNoticeView`); the
 * same names as the Expo app.
 */
export type TaskNoticeViewName =
  /** Owner of a task Slashie suspended: contact support, no reopen. */
  | 'notice.owner.taskSuspended'
  /** Customer whose booked worker is suspended, and the API lets them reopen. */
  | 'notice.owner.workerSuspended'
  /** Customer whose booked worker is suspended, and reopening isn't open to them. */
  | 'notice.owner.workerSuspendedOnHold'
  /** Booked worker whose customer is suspended: a notice only. */
  | 'notice.worker.customerSuspended'
  /** Booked or quoting worker on a task Slashie suspended. */
  | 'notice.worker.taskSuspended'
  /** Quoting worker (no booking) whose poster is suspended. */
  | 'notice.worker.posterSuspended'

export type TaskNoticeCopyKey = keyof (typeof bag)['en']['notice']

export type TaskNoticeConfig = {
  title: TaskNoticeCopyKey
  body: TaskNoticeCopyKey
  /** The one action under the body: mail support, or reopen the task (after a confirm). */
  action: 'contactSupport' | 'reopen' | null
}
