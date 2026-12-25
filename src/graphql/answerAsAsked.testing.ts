import {
  type DocumentNode,
  Kind,
  type SelectionNode,
  type SelectionSetNode,
} from 'graphql'

/**
 * What the API would send for `query` out of a sample answer: the fields it
 * asks for, and nothing else. A sample with more, such as an `id` that nobody
 * asked for, hides that Apollo can't keep the real one in memory.
 */
export function answerAsAsked<T>(query: DocumentNode, answer: T): T {
  const fragments = new Map<string, SelectionSetNode>()
  for (const it of query.definitions) {
    if (it.kind === Kind.FRAGMENT_DEFINITION) {
      fragments.set(it.name.value, it.selectionSet)
    }
  }

  /** Every field asked for, by its name in the answer, with what is asked under it. */
  const asked = (
    selections: readonly SelectionNode[],
    fields = new Map<string, SelectionNode[]>(),
  ) => {
    for (const it of selections) {
      if (it.kind === Kind.FIELD) {
        const name = it.alias?.value ?? it.name.value
        const under = it.selectionSet?.selections ?? []
        fields.set(name, [...(fields.get(name) ?? []), ...under])
        continue
      }
      const set =
        it.kind === Kind.INLINE_FRAGMENT
          ? it.selectionSet
          : fragments.get(it.name.value)
      if (set) asked(set.selections, fields)
    }
    return fields
  }

  const pick = (value: unknown, selections: SelectionNode[]): unknown => {
    if (Array.isArray(value)) return value.map((it) => pick(it, selections))
    if (!selections.length || value === null || typeof value !== 'object') {
      return value
    }
    const from = value as Record<string, unknown>
    return Object.fromEntries(
      [...asked(selections)]
        .filter(([name]) => name in from)
        .map(([name, under]) => [name, pick(from[name], under)]),
    )
  }

  const operation = query.definitions.find(
    (it) => it.kind === Kind.OPERATION_DEFINITION,
  )
  if (!operation) return answer
  return pick(answer, [...operation.selectionSet.selections]) as T
}
