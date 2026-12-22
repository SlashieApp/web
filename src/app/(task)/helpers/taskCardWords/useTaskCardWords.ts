'use client'

import { useMemo } from 'react'

import { useLocale } from '@/i18n/LocaleProvider'

import { type TaskCardWords, taskCardWords } from './taskCardWords'

/** The task card's words for the page's language; the same object until it changes. */
export function useTaskCardWords(): TaskCardWords {
  const locale = useLocale()
  return useMemo(() => taskCardWords(locale), [locale])
}
