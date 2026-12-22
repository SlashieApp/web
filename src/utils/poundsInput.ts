/**
 * A price as it is typed (Send a quote). The field keeps the digits, points
 * and commas a person types, without the pound sign; the amount is read from
 * that text. The Expo app's `poundsInput.ts` reads the same.
 */

/** "£1,500" to "1,500": what a price can be made of, and nothing else. */
export function cleanPoundsText(text: string): string {
  return text.replace(/[^\d.,]/g, '')
}

/** 1,500 or 12,500.50: a comma before every three digits. */
const GROUPED = /^\d{1,3}(?:,\d{3})+(?:\.\d{0,2})?$/
/** 85,50: a comma where the point goes, as in much of Europe. "85," is on its way there. */
const COMMA_PENCE = /^\d+,\d{0,2}$/
/** 85, 85. (still typing), 85.5 or .50. */
const PLAIN = /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/

/**
 * The amount in pounds, or null when there is none to send: nothing typed,
 * zero, or something that is not a price ("1.2.3", "85.555"). It never
 * guesses: "85,50" is £85.50, not £8,550.
 */
export function parsePoundsText(text: string): number | null {
  const typed = text.trim()
  let plain: string
  if (GROUPED.test(typed)) plain = typed.replaceAll(',', '')
  else if (COMMA_PENCE.test(typed)) plain = typed.replace(',', '.')
  else if (PLAIN.test(typed)) plain = typed
  else return null
  const pounds = Math.round(Number(plain) * 100) / 100
  return Number.isFinite(pounds) && pounds > 0 ? pounds : null
}

/** An amount back into the field: "85", or "61.50" when it has pence. */
export function poundsText(pounds: number | null | undefined): string {
  if (typeof pounds !== 'number' || !Number.isFinite(pounds) || pounds <= 0) {
    return ''
  }
  const pence = Math.round(pounds * 100)
  return pence % 100 === 0 ? String(pence / 100) : (pence / 100).toFixed(2)
}

/**
 * The amount after one press of plus (`by` above 0) or minus (below 0). With
 * nothing typed, plus starts at `startAt` (the customer's budget) or, with
 * none, at one step. Null when the press would leave nothing to send.
 */
export function steppedPounds(
  text: string,
  by: number,
  startAt?: number | null,
): number | null {
  const now = parsePoundsText(text)
  if (now === null) {
    if (by <= 0) return null
    return startAt && startAt > 0 ? startAt : by
  }
  const next = Math.round((now + by) * 100) / 100
  return next > 0 ? next : null
}
