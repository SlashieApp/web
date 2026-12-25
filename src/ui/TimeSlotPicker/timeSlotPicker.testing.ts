import { within } from 'storybook/test'

/**
 * How story checks find their way round a {@link TimeSlotPicker}, wherever it
 * is (a quote, the Propose new times dialog). Story helpers, not part of the
 * app.
 */

/** Time `n`: a group of its days, start time and length. */
export const timeOf = (root: HTMLElement, n: number) =>
  within(root).getByRole('group', { name: `Time ${n}` })

/** The parts of one time: the day strip, the pair of fields, and its error (if any). */
export function partsOf(time: HTMLElement) {
  const fields = time.lastElementChild as HTMLElement
  const [dayBlock, pairBlock] = [...fields.children] as HTMLElement[]
  const [strip, dayError] = [...dayBlock.children] as HTMLElement[]
  const [pair, timeError] = [...pairBlock.children] as HTMLElement[]
  const [startBox, durationBox] = [...pair.children] as HTMLElement[]
  return {
    fields,
    strip,
    pair,
    // Under the days while there is no day, then under the fields.
    error: dayError ?? timeError ?? null,
    start: startBox.firstElementChild as HTMLElement,
    duration: durationBox.firstElementChild as HTMLElement,
  }
}
