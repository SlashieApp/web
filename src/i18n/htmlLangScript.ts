import { DEFAULT_LOCALE, LOCALES, htmlLang } from './locales'

/**
 * Sets `<html lang>` from the address before anything is drawn. The root layout
 * cannot know the language: reading it from the request would make every page
 * render again for every visitor (web#888). `LocaleProvider` marks the page's
 * content on the server and keeps `<html lang>` right on later navigations.
 */
export const HTML_LANG_SCRIPT = LOCALES.filter(
  (locale) => locale !== DEFAULT_LOCALE,
)
  .map(
    (locale) =>
      `if(location.pathname.split('/')[1]==='${locale}')document.documentElement.lang='${htmlLang(locale)}'`,
  )
  .join(';')
