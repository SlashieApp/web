import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * Chakra empties a `@keyframes` written inside a component's `css`: the browser
 * gets the rule with no steps, there is no error, and nothing moves (FE-737,
 * FE-743). Keyframes live in the theme.
 */
const SRC = join(process.cwd(), 'src')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (path === join(SRC, 'theme')) return []
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

/** Whether the code writes one. A comment that names it does not count. */
function writesKeyframes(code: string): boolean {
  if (!code.includes('@keyframes')) return false
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      removeComments: true,
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ESNext,
    },
  })
  return outputText.includes('@keyframes')
}

describe('keyframes', () => {
  it('tells code from a comment', () => {
    expect(writesKeyframes("const css = { '@keyframes in': {} }")).toBe(true)
    expect(writesKeyframes('const css = `@keyframes in {}`')).toBe(true)
    expect(
      writesKeyframes('/** No `@keyframes` here. */\nexport const a = 1'),
    ).toBe(false)
    expect(writesKeyframes('export const a = 1 // @keyframes')).toBe(false)
  })

  it('are written only in the theme', () => {
    const offenders = sourceFiles(SRC)
      .filter((file) => writesKeyframes(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file).split(sep).join('/'))
    expect(
      offenders,
      'Move each @keyframes to `keyframes` in src/theme/chakraSystem.ts and keep only its name in `animation`.',
    ).toEqual([])
  })
})
