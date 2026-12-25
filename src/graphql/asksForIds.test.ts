import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { Kind, parse, visit } from 'graphql'
import { describe, expect, it } from 'vitest'

/**
 * Apollo keeps a thing that has an id under that id. The answer to a query
 * that doesn't ask for the id replaces what every other query had of it in
 * memory: Back then shows an empty list until the API answers again (FE-746).
 */
const SRC = join(process.cwd(), 'src')

function documents(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return documents(path)
    return /\.(gql|graphql)$/.test(entry.name) ? [path] : []
  })
}

/** The signed-in person, their worker and a task's quotes, without their id. */
function askedWithoutId(source: string): string[] {
  const without: string[] = []
  visit(parse(source), {
    Field(node, _key, _parent, _path, ancestors) {
      const parent = ancestors.findLast(
        (it) => 'kind' in it && it.kind === Kind.FIELD,
      )
      const parentName =
        parent && 'name' in parent && parent.name ? parent.name.value : null
      const name = node.name.value
      const needsId =
        (name === 'me' && !parentName) ||
        (name === 'worker' && parentName === 'me') ||
        name === 'quotes'
      if (!needsId) return
      const hasId = node.selectionSet?.selections.some(
        (it) => it.kind === Kind.FIELD && it.name.value === 'id',
      )
      if (!hasId) without.push(name)
    },
  })
  return without
}

describe('what a query asks for', () => {
  it.each([
    ['{ me { id worker { id bio } } }', []],
    ['{ me { email } }', ['me']],
    ['{ me { id worker { bio } } }', ['worker']],
    ['{ task(id: 1) { id worker { bio } quotes { id status } } }', []],
    ['{ tasks { id quotes { status } } }', ['quotes']],
  ])('%s lacks the id of %j', (source, without) => {
    expect(askedWithoutId(source)).toEqual(without)
  })

  it('has the id of the person, of their worker and of every quote', () => {
    const offenders = documents(SRC).flatMap((file) =>
      askedWithoutId(readFileSync(file, 'utf8')).map(
        (name) => `${relative(SRC, file).split(sep).join('/')}: ${name}`,
      ),
    )
    expect(
      offenders,
      'Ask for `id` there too, so that Apollo keeps one record of it.',
    ).toEqual([])
  })
})
