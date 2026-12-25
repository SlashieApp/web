// Event names follow PostHog-style convention ({object}_view, {action}_success|fail).
// Keep in sync with apollo src/data/posthog/events.ts (PostHogEvents.TASK_VIEW).
//
// Canonical marketplace loop (do not invent new funnel names):
//   task_create_success, quote_send_success, quote_accept_success,
//   job_done_success, order_confirm_success
//   (+ matching *_fail). Stale names are remapped in resolveAnalyticsEvent.

/** Allowlisted PostHog event names (short snake_case). */
export const EVENTS = {
  // Visitor / discovery
  browse_view: 'browse_view',
  search_card_impression: 'search_card_impression',
  task_detail_opened_from_search: 'task_detail_opened_from_search',
  browse_search: 'browse_search',
  browse_filter_date: 'browse_filter_date',
  browse_filter_budget: 'browse_filter_budget',
  browse_filters_clear: 'browse_filters_clear',
  task_view: 'task_view',
  task_not_found_view: 'task_not_found_view',
  worker_view: 'worker_view',
  pricing_view: 'pricing_view',
  billing_page_view: 'billing_page_view',
  billing_portal_open: 'billing_portal_open',
  checkout_start: 'checkout_start',
  checkout_success: 'checkout_success',
  checkout_cancel: 'checkout_cancel',
  quote_limit_reached: 'quote_limit_reached',
  login_gate: 'login_gate',

  // Auth
  login_success: 'login_success',
  login_fail: 'login_fail',
  register_success: 'register_success',
  register_fail: 'register_fail',
  google_login_success: 'google_login_success',
  google_login_fail: 'google_login_fail',
  apple_login_success: 'apple_login_success',
  apple_login_fail: 'apple_login_fail',
  password_reset_request: 'password_reset_request',
  password_reset_request_fail: 'password_reset_request_fail',
  password_reset_success: 'password_reset_success',
  password_reset_fail: 'password_reset_fail',

  // Email / phone verify
  email_verify_success: 'email_verify_success',
  email_verify_fail: 'email_verify_fail',
  email_resend_success: 'email_resend_success',
  email_resend_fail: 'email_resend_fail',
  phone_verify_send_success: 'phone_verify_send_success',
  phone_verify_send_fail: 'phone_verify_send_fail',
  phone_verify_success: 'phone_verify_success',
  phone_verify_fail: 'phone_verify_fail',
  email_change_request_success: 'email_change_request_success',
  email_change_request_fail: 'email_change_request_fail',
  contact_change_cancel: 'contact_change_cancel',

  // Customer
  task_create_success: 'task_create_success',
  task_create_fail: 'task_create_fail',
  quote_accept_success: 'quote_accept_success',
  quote_accept_fail: 'quote_accept_fail',
  requests_view: 'requests_view',
  my_tasks_view: 'my_tasks_view',
  // Owner reopens a cancelled task or booking (`from`: booking / bookingEnded
  // / cancelled). The same names as the Expo app.
  task_reopened: 'task_reopened',
  task_reopen_fail: 'task_reopen_fail',

  // Worker
  quote_send_success: 'quote_send_success',
  quote_send_fail: 'quote_send_fail',
  // Ask a worker to quote (FE-507)
  quote_invite_sent: 'quote_invite_sent',
  quote_invite_failed: 'quote_invite_failed',
  quote_invite_dismissed: 'quote_invite_dismissed',
  quote_invite_prompt_skipped: 'quote_invite_prompt_skipped',
  worker_setup_success: 'worker_setup_success',
  worker_setup_fail: 'worker_setup_fail',
  task_save_success: 'task_save_success',
  task_save_fail: 'task_save_fail',
  jobs_view: 'jobs_view',
  // Retired 2026-10-12 with the completion-code path; kept so historical
  // PostHog data still resolves. Nothing emits these now.
  job_verify_success: 'job_verify_success',
  job_verify_fail: 'job_verify_fail',

  // Profile / dashboard
  profile_update_success: 'profile_update_success',
  profile_update_fail: 'profile_update_fail',
  review_submit_success: 'review_submit_success',
  review_submit_fail: 'review_submit_fail',

  // Closure, by invoice since BE-155 / FE-641. The funnel keeps its names:
  // `job_done_*` is the worker sending their invoice (it was their Done),
  // `order_confirm_*` is the worker marking it paid, which completes the
  // booking (it was the second Done). `order_failed_*` is retired with
  // Failed. `invoice_dispute_*` is new, and outside the funnel: the
  // customer disputed the invoice.
  job_done_success: 'job_done_success',
  job_done_fail: 'job_done_fail',
  order_confirm_success: 'order_confirm_success',
  order_confirm_fail: 'order_confirm_fail',
  invoice_dispute_success: 'invoice_dispute_success',
  invoice_dispute_fail: 'invoice_dispute_fail',
  // The booked worker said "I’m on my way" (BE-180 / FE-718). Outside the
  // funnel. The minutes they gave are not in it.
  order_on_the_way_success: 'order_on_the_way_success',
  order_on_the_way_fail: 'order_on_the_way_fail',
  // Booking requests; `action` says which (request / confirm / decline / withdraw).
  order_reschedule_success: 'order_reschedule_success',
  order_reschedule_fail: 'order_reschedule_fail',
  order_cancel_success: 'order_cancel_success',
  order_cancel_fail: 'order_cancel_fail',

  // Trust / report
  report_submit_success: 'report_submit_success',
  report_submit_fail: 'report_submit_fail',

  // Product feedback
  feedback_submit_success: 'feedback_submit_success',
  feedback_submit_fail: 'feedback_submit_fail',

  // Global errors
  graphql_error: 'graphql_error',
  api_fetch_fail: 'api_fetch_fail',
} as const

export type AnalyticsEvent = (typeof EVENTS)[keyof typeof EVENTS]

export type CaptureProperties = Record<
  string,
  string | number | boolean | null | undefined
>

export type CaptureOptions = {
  /**
   * Flush this event immediately (survives StepFlow `router.replace` after
   * quote/task submit). Prefer this for mutation success/fail.
   */
  sendInstantly?: boolean
}

/**
 * Dead names that must not be the only capture path. Values are the
 * canonical catalogue names that historically fired in PostHog.
 *
 * `task_created` still appears from posthog-react-native (Expo). Web rewrites
 * it if it is ever captured here so Ledger funnels see `task_create_success`.
 */
export const STALE_EVENT_ALIASES = {
  task_created: EVENTS.task_create_success,
  task_create_succeeded: EVENTS.task_create_success,
  task_create_failed: EVENTS.task_create_fail,
  quote_submitted: EVENTS.quote_send_success,
  quote_sent: EVENTS.quote_send_success,
  quote_send_succeeded: EVENTS.quote_send_success,
  quote_send_failed: EVENTS.quote_send_fail,
  order_completed: EVENTS.job_verify_success,
  job_completed: EVENTS.job_verify_success,
  membership_checkout_started: EVENTS.checkout_start,
  billing_portal_opened: EVENTS.billing_portal_open,
  quote_accepted: EVENTS.quote_accept_success,
  quote_accept_succeeded: EVENTS.quote_accept_success,
  quote_accept_failed: EVENTS.quote_accept_fail,
  job_verify_code_succeeded: EVENTS.job_verify_success,
  job_verify_code_failed: EVENTS.job_verify_fail,
  job_mark_done_succeeded: EVENTS.job_done_success,
  job_mark_done_failed: EVENTS.job_done_fail,
  order_confirm_succeeded: EVENTS.order_confirm_success,
  order_confirm_failed: EVENTS.order_confirm_fail,
} as const satisfies Record<string, AnalyticsEvent>

const CANONICAL_EVENT_VALUES = new Set<string>(Object.values(EVENTS))

/** Rewrite stale / FE-64 past-tense names to the canonical catalogue. */
export function resolveAnalyticsEvent(event: string): string {
  const aliased = STALE_EVENT_ALIASES[event as keyof typeof STALE_EVENT_ALIASES]
  if (aliased) return aliased
  return event
}

export function isCanonicalAnalyticsEvent(
  event: string,
): event is AnalyticsEvent {
  return CANONICAL_EVENT_VALUES.has(event)
}
