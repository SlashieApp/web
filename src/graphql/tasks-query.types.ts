import type {
  Price,
  TaskBookingStatus,
  TaskBudget,
  TaskDateTime,
  TaskPaymentMethod,
} from '@codegen/schema'

/**
 * Types for task list operations. Prefer `@codegen/schema` once codegen runs.
 */
export type TaskQuoteListItem = {
  id: string
  taskId: string
  workerUserId: string
  price?: Price | null
  message?: string | null
  status: string
  createdAt: unknown
  /** When it stopped being live (BE-127). `MyQuotes` selects it; your own quote's only. */
  closedAt?: unknown
  worker?: {
    id: string
    profile?: { name?: string | null; avatarUrl?: string | null } | null
  } | null
}

export type TaskMapLocationFields = {
  lat?: number | null
  lng?: number | null
  name?: string | null
  address?: string | null
}

export type TaskListItem = {
  id: string
  title: string
  description: string
  /** BE-79: open strings, 1 to 10 per task. */
  categories: string[]
  location?: TaskMapLocationFields | null
  status: string
  /**
   * Where the task's booking stands (BE-113). `quotedTasks` selects it, since
   * your PENDING quote stays PENDING while someone else is booked.
   */
  bookingStatus?: TaskBookingStatus
  /** Public view count; null during cold-start. Browse `tasks` only. */
  views?: number | null
  createdAt: unknown
  /** Booked or cancelled (BE-127). `MyRequests` selects it; the owner only. */
  closedAt?: unknown
  completedAt?: unknown
  confirmedAt?: unknown
  datetime?: TaskDateTime | null
  /** No budget is an open budget (BE-139); the queries read `unit`, not `type`. */
  budget?: Pick<
    TaskBudget,
    'amount' | 'currency' | 'unit' | 'customUnit'
  > | null
  /** Every way to pay the poster accepts (BE-148), on open-budget tasks too. */
  paymentMethods?: TaskPaymentMethod[] | null
  /** Marked urgent by a poster with Slashie Pro (BE-149). */
  isUrgent?: boolean | null
  contactMethod?: string | null
  images?: string[]
  poster?: {
    id: string
    profile?: { name?: string | null; avatarUrl?: string | null } | null
  } | null
  /**
   * Hub lists (`tasksPosted`, `quotedTasks`) select full quotes; browse `tasks`
   * selects `id` and `workerUserId` (to mark the tasks you quoted on). Guests get [].
   */
  quotes?: TaskQuoteListItem[]
}

export type TasksQueryData = {
  tasks: TaskListItem[]
}

export type MyRequestsQueryData = {
  me: {
    id: string
    tasksPosted: TaskListItem[]
  } | null
}

export type MyQuotesQueryData = {
  me: {
    id: string
    worker: {
      id: string
      quotedTasks: TaskListItem[]
    } | null
  } | null
}
