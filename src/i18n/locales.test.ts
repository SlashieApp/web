import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { formatMessage, loadPageI11n } from './loadPageI11n'
import {
  API_TO_LOCALE,
  LOCALE_TO_API,
  isAppLocale,
  localeFromApi,
} from './locales'
import {
  localeFromPathname,
  stripLocalePrefix,
  swapLocaleInPath,
  withLocale,
} from './navigation'

describe('locales', () => {
  it('maps GraphQL language enums', () => {
    expect(LOCALE_TO_API['zh-hk']).toBe('ZH_TW')
    expect(API_TO_LOCALE.ZH_TW).toBe('zh-hk')
    expect(localeFromApi('EN')).toBe('en')
    expect(isAppLocale('zh-hk')).toBe(true)
    expect(isAppLocale('zh-TW')).toBe(false)
  })
})

describe('navigation', () => {
  it('strips locale slugs; default locale stays unprefixed', () => {
    expect(stripLocalePrefix('/en/pricing')).toBe('/pricing')
    expect(stripLocalePrefix('/zh-hk')).toBe('/')
    expect(stripLocalePrefix('/home')).toBe('/home')
    expect(withLocale('zh-hk', '/pricing')).toBe('/zh-hk/pricing')
    expect(withLocale('zh-hk', '/home')).toBe('/zh-hk/home')
    expect(withLocale('en', '/')).toBe('/')
    expect(withLocale('en', '/home')).toBe('/home')
    expect(withLocale('en', '/search?mode=tasks')).toBe('/search?mode=tasks')
    expect(localeFromPathname('/zh-hk/pricing')).toBe('zh-hk')
    expect(localeFromPathname('/pricing')).toBe('en')
    expect(swapLocaleInPath('/en/pricing', 'zh-hk')).toBe('/zh-hk/pricing')
    expect(swapLocaleInPath('/zh-hk/home', 'en')).toBe('/home')
    expect(swapLocaleInPath('/home', 'zh-hk')).toBe('/zh-hk/home')
  })
})

describe('loadPageI11n', () => {
  const bag = {
    en: { title: 'Hello', body: 'World {name}' },
    zh_hk: { title: '你好', body: '世界 {name}' },
  }

  it('picks locale bundle and formats messages', () => {
    expect(loadPageI11n(bag, 'zh-hk').title).toBe('你好')
    expect(
      formatMessage(loadPageI11n(bag, 'en').body, { name: 'Slashie' }),
    ).toBe('World Slashie')
  })
})

describe('marketing page dictionaries', () => {
  const requiredDictionaries = [
    'src/ui/Header/i11n.json',
    'src/ui/MobileBottomNav/i11n.json',
    'src/ui/Footer/i11n.json',
    'src/ui/LanguageSwitcher/i11n.json',
    'src/ui/Toast/i11n.json',
    'src/app/(dashboard)/i11n.json',
    'src/app/(marketing)/i11n.chrome.json',
    'src/app/(marketing)/i11n.json',
    'src/app/(marketing)/[locale]/pricing/i11n.json',
    'src/app/(marketing)/[locale]/cookies/i11n.json',
    'src/app/(marketing)/[locale]/privacy/i11n.json',
    'src/app/(marketing)/[locale]/terms/i11n.json',
    'src/app/(marketing)/[locale]/help/safety/i11n.json',
    'src/ui/ReportDialog/i11n.json',
    'src/ui/CameraCapture/i11n.json',
    'src/ui/ImagePreview/i11n.json',
    'src/ui/PhotoSourcePicker/i11n.json',
    'src/ui/PhotoTile/i11n.json',
    'src/ui/ReviewForm/i11n.json',
    'src/ui/FeedbackDialog/i11n.json',
    'src/ui/SafetyNotice/i11n.json',
    'src/app/(auth)/components/i11n.json',
  ]

  it.each(requiredDictionaries)(
    '%s contains en and zh_hk bundles',
    (relativePath) => {
      const absolutePath = join(process.cwd(), relativePath)

      expect(existsSync(absolutePath), `${relativePath} should exist`).toBe(
        true,
      )

      const dictionary = JSON.parse(
        readFileSync(absolutePath, 'utf8'),
      ) as Record<string, unknown>
      expect(dictionary.en, `${relativePath} should include en`).toBeTruthy()
      expect(
        dictionary.zh_hk,
        `${relativePath} should include zh_hk`,
      ).toBeTruthy()
    },
  )
})
