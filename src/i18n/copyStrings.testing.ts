import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import type { I11nKey } from './locales'

export type CopyString = { where: string; text: string }

/**
 * Terms, Privacy and Cookies. Sign-ups are tied to their dated text, so a rule
 * about words or marks never reaches them.
 */
const LEGAL = /^app\/\(marketing\)\/\[locale\]\/(terms|privacy|cookies)\//

/** Every line of web's copy files in one language, with where it lives. */
export function copyStrings(
  language: I11nKey,
  { legal = false }: { legal?: boolean } = {},
): CopyString[] {
  const out: CopyString[] = []
  const walk = (value: unknown, where: string) => {
    if (typeof value === 'string') {
      out.push({ where, text: value })
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        walk(child, `${where}.${key}`)
      }
    }
  }
  const src = join(process.cwd(), 'src')
  const files = readdirSync(src, { recursive: true })
    .map((path) => String(path).replaceAll('\\', '/'))
    .filter((path) => path.endsWith('i11n.json'))
    .filter((path) => legal || !LEGAL.test(path))
  for (const file of files) {
    const bag = JSON.parse(readFileSync(join(src, file), 'utf8'))
    walk(bag?.[language], `${file} ${language}`)
  }
  return out
}

/** The lines that break a rule, as `where: text`, for a readable failure. */
export function linesMatching(strings: CopyString[], rule: RegExp): string[] {
  return strings
    .filter(({ text }) => rule.test(text))
    .map(({ where, text }) => `${where}: ${text}`)
}
