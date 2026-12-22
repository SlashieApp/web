import { parsePoundsText } from '@/utils/poundsInput'
import type { TimeSlotDraft } from '@/utils/timeSlots'

/** The longest message a quote can carry. */
export const QUOTE_MESSAGE_MAX = 250

/** What the quote form holds while it is being filled in. */
export type QuoteDraft = {
  /** The price as typed. */
  price: string
  message: string
  slots: readonly TimeSlotDraft[]
}

/** The amount where the text is one ("85.00" is "85"), else what was typed. */
function priceOf(text: string) {
  return parsePoundsText(text) ?? text.trim()
}

/** The times with something in them: an empty row was only ever offered. */
function timesOf(slots: readonly TimeSlotDraft[]) {
  return slots
    .filter((slot) => slot.date || slot.time || slot.durationMinutes != null)
    .map((slot) => [slot.date, slot.time, slot.durationMinutes ?? null])
}

/**
 * Whether leaving would lose something: the form is no longer what it was
 * when it opened (empty, or the quote they sent).
 */
export function quoteDraftChanged(start: QuoteDraft, now: QuoteDraft): boolean {
  return (
    priceOf(start.price) !== priceOf(now.price) ||
    start.message.trim() !== now.message.trim() ||
    JSON.stringify(timesOf(start.slots)) !== JSON.stringify(timesOf(now.slots))
  )
}
