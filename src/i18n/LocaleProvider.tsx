'use client'

import { usePathname } from 'next/navigation'
import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
} from 'react'

import { type AppLocale, DEFAULT_LOCALE, htmlLang } from '@/i18n/locales'
import { localeFromPathname, withLocale } from '@/i18n/navigation'

type LocaleContextValue = {
  locale: AppLocale
  /** Localize an internal href for the active locale. */
  href: (path: string) => string
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  href: (path) => withLocale(DEFAULT_LOCALE, path),
})

/**
 * The language of the page, from its address. The root layout cannot know it
 * (see there), so the content is marked with it here, on the server too, and
 * `<html lang>` follows when a visitor changes language. The wrapper draws no
 * box of its own.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/'
  const value = useMemo<LocaleContextValue>(() => {
    const locale = localeFromPathname(pathname)
    return {
      locale,
      href: (path: string) => withLocale(locale, path),
    }
  }, [pathname])

  const lang = htmlLang(value.locale)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <LocaleContext.Provider value={value}>
      <div lang={lang} style={{ display: 'contents' }}>
        {children}
      </div>
    </LocaleContext.Provider>
  )
}

export function useLocale(): AppLocale {
  return useContext(LocaleContext).locale
}

/** Locale-aware href helper for client components. */
export function useLocalizedHref(): (path: string) => string {
  return useContext(LocaleContext).href
}
