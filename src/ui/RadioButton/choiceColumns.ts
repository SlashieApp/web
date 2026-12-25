import type { SystemStyleObject } from '@chakra-ui/react'

export type ChoiceColumnStep = {
  /** The group's own width, not the window's. */
  from: `${number}rem`
  columns: number
}

/**
 * Options per row in a choice group, by the width of the group itself, so a
 * narrow panel stacks on a wide window too. A number: that many from 28rem,
 * one under another below. A shape: `base`, then each `wider` step in order,
 * narrowest first.
 */
export type ChoiceColumns =
  | number
  | { base: number; wider: readonly ChoiceColumnStep[] }

const tracks = (columns: number) => `repeat(${columns}, minmax(0, 1fr))`

/** For the grid inside a box with `containerType="inline-size"`. */
export function choiceColumnsCss(columns: ChoiceColumns): SystemStyleObject {
  const { base, wider } =
    typeof columns === 'number'
      ? { base: 1, wider: [{ from: '28rem', columns }] }
      : columns
  return {
    gridTemplateColumns: tracks(base),
    ...Object.fromEntries(
      wider.map((step) => [
        `@container (width >= ${step.from})`,
        { gridTemplateColumns: tracks(step.columns) },
      ]),
    ),
  }
}
