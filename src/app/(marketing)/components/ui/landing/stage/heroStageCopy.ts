import taskBudgetBag from '@/app/(task)/helpers/taskBudget/i11n.json'
import taskPaymentBag from '@/app/(task)/helpers/taskPayment/i11n.json'
import taskBag from '@/app/(task)/tasks/[slug]/i11n.json'
import { loadPageI11n } from '@/i18n/loadPageI11n'
import type { AppLocale } from '@/i18n/locales'
import modalBag from '@/ui/Modal/i11n.json'
import safetyBag from '@/ui/SafetyNotice/i11n.json'

import marketingBag from '../../../../i11n.json'

/** The demo's own data (`landing.heroStage`): its tasks, people and prices. */
type HeroStageData = (typeof marketingBag)['en']['landing']['heroStage']

export type HeroStageTask = HeroStageData['tasks'][number]
/** A quote that arrives while the scene plays. */
export type HeroStageQuote = HeroStageTask['pulses'][number]

/**
 * The words on the task page the scene draws, taken from the task page's own
 * bag, the budget's and the payment's, and the accept dialog's
 * (`SafetyConfirmDialog` in a `Modal`), so the demo always says what the
 * product says.
 */
export type HeroStageUi = {
  open: string
  booked: string
  viewQuote: string
  compareQuotes: string
  message: string
  quotesOne: string
  quotesMany: string
  sortLabel: string
  sortRecommended: string
  accept: string
  bestMatch: string
  respondedJustNow: string
  respondedMinutes: string
  yourTask: string
  location: string
  locationNote: string
  task: string
  when: string
  budget: string
  fixedPrice: string
  cash: string
  bookedHeadline: string
  bookedSubline: string
  stageBooked: string
  stageJobDay: string
  stageInvoiceSent: string
  stagePaid: string
  yourWorker: string
  agreedPrice: string
  agreedTotal: string
  helpHeading: string
  shareTask: string
  editTask: string
  previewTask: string
  payingSafely: string
  cancelTask: string
  reschedule: string
  cancelBooking: string
  analytics: string
  views: string
  quotes: string
  acceptTitle: string
  pickSlot: string
  pickSlotHint: string
  safetyLine: string
  acceptHint: string
  cancel: string
  acceptQuote: string
}

export type HeroStageCopy = HeroStageData & {
  /** The tag that says the scene is made up: the phone demos' own. */
  exampleTag: string
  ui: HeroStageUi
}

/**
 * The hero scene's copy for a locale: the demo's data and its tag from the
 * marketing bag and the product's words from the task page's bags. Runs on the
 * server, so only these strings reach the browser, not the whole bags.
 */
export function buildHeroStageCopy(
  data: HeroStageData,
  locale: AppLocale,
): HeroStageCopy {
  const t = loadPageI11n(taskBag, locale)
  const safety = loadPageI11n(safetyBag, locale)
  const { stages } = t.booking
  return {
    ...data,
    exampleTag: loadPageI11n(marketingBag, locale).landing.phone.exampleTag,
    ui: {
      open: t.statusPill.OPEN,
      booked: t.statusPill.AWARDED,
      viewQuote: t.cta.viewQuote,
      compareQuotes: t.cta.compareQuotes,
      message: t.cta.message,
      quotesOne: t.quotes.countOne,
      quotesMany: t.quotes.count,
      sortLabel: t.quotes.sortLabel,
      sortRecommended: t.quotes.sortRecommended,
      accept: t.quotes.card.accept,
      bestMatch: t.quotes.card.bestMatch,
      respondedJustNow: t.quotes.respondedJustNow,
      respondedMinutes: t.quotes.respondedMinutes,
      yourTask: t.summary.ownerTaskHeadline,
      location: t.details.location,
      locationNote: t.details.locationOwnerNote,
      task: t.details.task,
      when: t.details.when,
      budget: t.details.budget,
      fixedPrice: loadPageI11n(taskBudgetBag, locale).unit.TOTAL,
      cash: loadPageI11n(taskPaymentBag, locale).method.CASH,
      bookedHeadline: t.summary.ownerBookedHeadline,
      bookedSubline: t.summary.ownerBookedSubline,
      stageBooked: stages.booked,
      stageJobDay: stages.jobDay,
      stageInvoiceSent: stages.invoiceSent,
      stagePaid: stages.paid,
      yourWorker: t.booking.yourWorker,
      agreedPrice: t.quotes.agreedPrice,
      agreedTotal: t.order.agreedTotal,
      helpHeading: t.actions.helpHeading,
      shareTask: t.actions.shareTask,
      editTask: t.actions.editTask,
      previewTask: t.actions.previewTask,
      payingSafely: t.actions.payingMeetingSafely,
      cancelTask: t.actions.cancelTask,
      reschedule: t.requests.reschedule,
      cancelBooking: t.requests.cancelBooking,
      analytics: t.analytics.heading,
      views: t.analytics.views,
      quotes: t.analytics.quotes,
      acceptTitle: safety.acceptTitle,
      pickSlot: t.quotes.pickSlot,
      pickSlotHint: t.quotes.pickSlotHint,
      safetyLine: safety.oneLiner,
      acceptHint: safety.acceptHint,
      cancel: loadPageI11n(modalBag, locale).cancel,
      acceptQuote: safety.acceptCta,
    },
  }
}
