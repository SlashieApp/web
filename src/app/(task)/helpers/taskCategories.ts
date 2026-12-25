import { z } from 'zod'

import { loadPageI11n } from '@/i18n/loadPageI11n'
import type { AppLocale } from '@/i18n/locales'

import wordsBag from './taskCardWords/i11n.json'

/**
 * Canonical task category codes sent with `createTask`. Keep aligned with the API;
 * legacy tasks may surface other strings — use {@link taskCategoryDisplayLabel}.
 */
export const TASK_CREATE_CATEGORY_VALUES = [
  'GENERAL',
  'DELIVERY',
  'HANDYMAN',
  'TECH_SETUP',
  'CLEANING',
  'MOVING',
] as const

export type TaskCreateCategoryValue =
  (typeof TASK_CREATE_CATEGORY_VALUES)[number]

const LABELS = {
  GENERAL: 'General / other',
  DELIVERY: 'Delivery',
  HANDYMAN: 'Handyman',
  TECH_SETUP: 'Tech setup',
  CLEANING: 'Cleaning',
  MOVING: 'Moving',
} as const satisfies Record<TaskCreateCategoryValue, string>

/** Human-readable label for API category strings */
export function taskCategoryDisplayLabel(
  category: string | null | undefined,
): string | null {
  if (!category?.trim()) return null
  const key = category.trim().toUpperCase().replace(/\s+/g, '_')
  if (key in LABELS) return LABELS[key as TaskCreateCategoryValue]
  const trimmed = category.trim()
  // Legacy codes (SOME_CODE) read as words; open strings (BE-79) stay as typed.
  if (!/^[A-Z0-9_]+$/.test(trimmed)) return trimmed
  return trimmed
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Labels for a task's categories (BE-79: open strings; legacy codes read nicely). */
export function taskCategoryLabels(
  categories: readonly string[] | null | undefined,
): string[] {
  return (categories ?? [])
    .map((category) => taskCategoryDisplayLabel(category))
    .filter((label): label is string => Boolean(label))
}

/** One line for tight spots: "Cleaning", or "Cleaning, Moving +1" with `max` 2. */
export function taskCategoriesSummary(
  categories: readonly string[] | null | undefined,
  max = 1,
  locale: AppLocale = 'en',
): string | null {
  const labels = taskCategoryLabels(categories)
  if (labels.length === 0) return null
  const shown = shownTaskCategoryList(labels.slice(0, max), locale)
  return labels.length > max ? `${shown} +${labels.length - max}` : shown
}

/** BE-79 limits, mirrored so the form says so before the API does. */
export const TASK_CATEGORIES_MAX = 10
export const TASK_CATEGORY_MAX_CHARS = 64

/** Offered until real tasks make `popularTaskCategories` useful. */
export const STARTER_TASK_CATEGORIES = [
  'Cleaning',
  'Moving',
  'Repairs',
  'Plumbing',
  'Electrical',
  'Gardening',
  'Painting',
  'Assembly',
] as const

/** Trim and collapse inner spaces, as the API does. */
export function normaliseTaskCategory(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

/** The starter a category is, ignoring case and the spaces around it. */
function starterTaskCategory(category: string) {
  const key = normaliseTaskCategory(category).toLowerCase()
  return STARTER_TASK_CATEGORIES.find((name) => name.toLowerCase() === key)
}

/** A starter's Chinese word becomes the starter; any other word stays. */
function chineseToStarter(word: string): string {
  const starter = STARTER_TASK_CATEGORIES.find(
    (name) => wordsBag.zh_hk[`category${name}`] === word,
  )
  return starter ?? word
}

/**
 * Categories saved earlier, as a form takes them in (FE-755): one saved as a
 * starter's Chinese word is that starter. Left as it is, 清潔 and Cleaning
 * would be two pins with one name, each saving its own word.
 */
export function savedTaskCategories(saved: readonly string[]): string[] {
  const words = saved.map(chineseToStarter)
  const keys = words.map((word) => word.toLowerCase())
  return words.filter((_, index) => keys.indexOf(keys[index]) === index)
}

/**
 * A saved category as the reader sees it (FE-755): the starters in their
 * language, anything else as it is. For drawing only: what is saved, searched
 * and sent stays the saved word. `among`: the saved words drawn together. A
 * task from before may have saved the Chinese word itself: the starter stays
 * in English beside it, so that no two read the same.
 */
export function shownTaskCategory(
  category: string,
  locale: AppLocale,
  among: readonly string[] = [],
): string {
  const starter = locale === 'en' ? undefined : starterTaskCategory(category)
  if (!starter) return category
  const shown = loadPageI11n(wordsBag, locale)[`category${starter}`]
  return among.includes(shown) ? category : shown
}

/** Several saved categories as one line: "Cleaning, Moving" or "清潔、搬運". */
export function shownTaskCategoryList(
  categories: readonly string[],
  locale: AppLocale,
): string {
  return categories
    .map((category) => shownTaskCategory(category, locale, categories))
    .join(locale === 'en' ? ', ' : '、')
}

/** What ends a category in the field: either keyboard's comma, or 、. */
export const TASK_CATEGORY_SEPARATOR = /[,，、]/

/** The word to save for one typed word. */
function typedTaskCategory(typed: string, locale: AppLocale): string {
  const category = chineseToStarter(typed)
  return (locale !== 'en' && starterTaskCategory(category)) || category
}

/**
 * Typed text as it is to be saved (FE-755), still a comma list: a starter's
 * Chinese word becomes its English one, and on a Chinese page so does the
 * English word in any case. Only for typed text: a suggestion is added as is.
 */
export function typedTaskCategories(raw: string, locale: AppLocale): string {
  return raw
    .split(TASK_CATEGORY_SEPARATOR)
    .map((part) => typedTaskCategory(normaliseTaskCategory(part), locale))
    .join(',')
}

export type AddTaskCategoryResult = {
  categories: string[]
  error?: 'tooMany' | 'tooLong'
}

/**
 * Add a typed or suggested category. Comma-separated input adds several.
 * Duplicates (ignoring case) and blanks are skipped, like the API.
 */
export function addTaskCategories(
  current: readonly string[],
  raw: string,
): AddTaskCategoryResult {
  const next = [...current]
  const seen = new Set(next.map((c) => c.toLowerCase()))
  for (const part of raw.split(',')) {
    const category = normaliseTaskCategory(part)
    if (!category || seen.has(category.toLowerCase())) continue
    if (category.length > TASK_CATEGORY_MAX_CHARS) {
      return { categories: next, error: 'tooLong' }
    }
    if (next.length >= TASK_CATEGORIES_MAX) {
      return { categories: next, error: 'tooMany' }
    }
    next.push(category)
    seen.add(category.toLowerCase())
  }
  return { categories: next }
}

/**
 * The pins on the category field: suggestions first (popular, then starters,
 * still shown once chosen), then categories the poster typed that are not
 * suggestions. Others is not a category; the field adds it itself.
 */
export function taskCategoryPins(
  popular: readonly string[],
  added: readonly string[],
  limit = 12,
): { suggestions: string[]; custom: string[] } {
  const suggestions: string[] = []
  const seen = new Set<string>()
  for (const raw of [...popular, ...STARTER_TASK_CATEGORIES]) {
    const category = chineseToStarter(normaliseTaskCategory(raw))
    const key = category.toLowerCase()
    if (!category || seen.has(key)) continue
    seen.add(key)
    suggestions.push(category)
    if (suggestions.length >= limit) break
  }
  const custom = added.filter((category) => !seen.has(category.toLowerCase()))
  return { suggestions, custom }
}

/** Popular categories first, then the starter list; none already added. */
export function suggestedTaskCategories(
  popular: readonly string[],
  added: readonly string[],
  limit = 12,
): string[] {
  const seen = new Set(added.map((c) => c.toLowerCase()))
  const out: string[] = []
  for (const raw of [...popular, ...STARTER_TASK_CATEGORIES]) {
    const category = normaliseTaskCategory(raw)
    const key = category.toLowerCase()
    if (!category || seen.has(key)) continue
    seen.add(key)
    out.push(category)
    if (out.length >= limit) break
  }
  return out
}

/** Form field: 1 to 10 categories, each up to 64 characters (copy keys). */
export const taskCategoriesSchema = z
  .array(
    z.string().trim().min(1).max(TASK_CATEGORY_MAX_CHARS, 'categoryTooLong'),
  )
  .min(1, 'categoryRequired')
  .max(TASK_CATEGORIES_MAX, 'tooManyCategories')
