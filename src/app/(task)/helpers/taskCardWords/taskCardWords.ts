import { loadPageI11n } from '@/i18n/loadPageI11n'
import type { AppLocale } from '@/i18n/locales'

import { type TaskBudgetCopy, taskBudgetBag } from '../taskBudget/taskBudget'
import bag from './i11n.json'

/**
 * The time, distance and place words on a task's card and on its map pin, and
 * the starter categories' names.
 */
export type TaskCardCopy = (typeof bag)['en']

/**
 * Everything the task card and pin builders need to write in the reader's
 * language (FE-675). They are plain functions, also run on the server, so the
 * words come in as one argument: the budget's, the time and distance's, and
 * the locale its dates are written in.
 */
export type TaskCardWords = {
  budget: TaskBudgetCopy
  card: TaskCardCopy
  dateLocale: 'en-GB' | 'zh-HK'
}

export function taskCardWords(locale: AppLocale): TaskCardWords {
  return {
    budget: loadPageI11n(taskBudgetBag, locale),
    card: loadPageI11n(bag, locale),
    dateLocale: locale === 'zh-hk' ? 'zh-HK' : 'en-GB',
  }
}
