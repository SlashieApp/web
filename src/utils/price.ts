import type { Currency, Price, TaskBudget } from '@codegen/schema'

type PriceLike = Pick<Price, 'amount' | 'currency'> | null | undefined
type PriceAmountLike = { amount: number } | PriceLike | null | undefined
type BudgetLike =
  | (Pick<TaskBudget, 'amount'> & {
      currency?: TaskBudget['currency'] | string
    })
  | null
  | undefined

function toIsoCurrency(currency: Currency | string) {
  if (currency === 'GBP') return 'GBP'
  return currency
}

const gbpMajorFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
})

/** UK-locale pounds in major units (e.g. 150 → `£150`, 1500 → `£1,500`). */
export function formatGbpMajor(pounds: number) {
  return gbpMajorFormatter.format(pounds)
}

export function priceToPence(price: PriceAmountLike): number | null {
  const amount = price?.amount
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null
  return Math.round(amount * 100)
}

/** Budget amounts use major units (e.g. pounds), same as `Price`. */
export function budgetToPence(budget: BudgetLike): number | null {
  return priceToPence(budget)
}

/**
 * The one rule for a quote, an agreed price and an invoice total: whole
 * pounds read "£85", an amount with pence shows both digits ("£61.50").
 * `amount` is in major units. Budgets keep whole pounds
 * (`formatBudgetAmount`).
 */
export function formatPriceAmount(
  amount: number,
  currency: Currency | string = 'GBP',
): string {
  const pence = Math.round(amount * 100)
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: toIsoCurrency(currency),
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pence / 100)
}

/** A quote or agreed price (see `formatPriceAmount`). */
export function formatPrice(price: PriceLike, fallback = 'Open') {
  if (!price) return fallback
  return formatPriceAmount(price.amount, price.currency)
}

/** The same rule for an amount already in pence. */
export function formatPencePrice(pence: number): string {
  return formatPriceAmount(pence / 100)
}

export function formatBudgetAmount(budget: BudgetLike, fallback = 'Open') {
  if (!budget || budget.currency == null) return fallback
  const currency = toIsoCurrency(budget.currency)
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(budget.amount)
}
