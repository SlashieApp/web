import { runInNewContext } from 'node:vm'

import { describe, expect, it } from 'vitest'

import { HTML_LANG_SCRIPT } from './htmlLangScript'

/** `<html lang>` after the script ran at this address. */
function langAt(pathname: string): string {
  const document = { documentElement: { lang: 'en' } }
  runInNewContext(HTML_LANG_SCRIPT, { document, location: { pathname } })
  return document.documentElement.lang
}

describe('HTML_LANG_SCRIPT', () => {
  it.each(['/zh-hk', '/zh-hk/home', '/zh-hk/tasks/42'])(
    'marks %s as Chinese',
    (pathname) => expect(langAt(pathname)).toBe('zh-HK'),
  )

  it.each(['/', '/home', '/zh-hkx/home', '/tasks/zh-hk'])(
    'leaves %s in English',
    (pathname) => expect(langAt(pathname)).toBe('en'),
  )
})
