import { notFound } from 'next/navigation'

import { type AppLocale, LOCALES, isAppLocale } from './locales'

/** The props of a page or layout under a `[locale]` folder. */
export type LocaleParams = { params: Promise<{ locale: string }> }

/** `generateStaticParams` of a `[locale]` folder: one copy per language. */
export function localeStaticParams(): { locale: AppLocale }[] {
  return LOCALES.map((locale) => ({ locale }))
}

/**
 * The language of a page under a `[locale]` folder, from its route. Unlike
 * `getRequestLocale` it reads nothing from the request, which would make the
 * page render again for every visitor.
 */
export async function localeFromParams(
  params: LocaleParams['params'],
): Promise<AppLocale> {
  const { locale } = await params
  return isAppLocale(locale) ? locale : notFound()
}
