import { type AppLocale, htmlLang } from '@/i18n/locales'

/**
 * A wait in the unit a person would use, in the reader's language:
 * "40 minutes", 「24 小時」. Seconds up to 90, then minutes up to 90, then
 * hours. Always rounded up, so nobody comes back too early.
 */
export function waitInWords(seconds: number, locale: AppLocale): string {
  const [unit, unitSeconds] =
    seconds <= 90
      ? ['second', 1]
      : seconds <= 90 * 60
        ? ['minute', 60]
        : ['hour', 60 * 60]
  return new Intl.NumberFormat(htmlLang(locale), {
    style: 'unit',
    unit,
    unitDisplay: 'long',
  }).format(Math.ceil(seconds / unitSeconds))
}
