import type { SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'

import { isTextField } from '@/utils/watchKeyboard'

/**
 * For a press that removes the control pressed (a photo's ✕, a chip): the
 * focus stays by it instead of falling to the top of the page. It goes to the
 * control now in its place, else the one before, else the add control, else
 * the group.
 *
 * The group carries `data-focus-group` (with `tabIndex={-1}` if it can be
 * left holding the focus), each control of a list `data-focus-item="<list>"`,
 * and the control that adds one `data-focus-add`.
 */
export function removeKeepingFocus(
  event: SyntheticEvent<HTMLElement>,
  remove: () => void,
) {
  const pressed = event.currentTarget
  const group = pressed.closest<HTMLElement>('[data-focus-group]')
  const list = pressed.dataset.focusItem
  const items = () => [
    ...(group?.querySelectorAll<HTMLElement>(`[data-focus-item="${list}"]`) ??
      []),
  ]
  const at = items().indexOf(pressed)
  // What is left has to be on the page before it can take the focus.
  flushSync(remove)
  const left = items()
  const add = group?.querySelector<HTMLElement>(
    '[data-focus-add]:not(:disabled)',
  )
  // A tap never goes to a text field: it would open the keyboard. A press made
  // with the keyboard has no click count.
  const byKeyboard = (event.nativeEvent as UIEvent).detail === 0
  const addable = add && (byKeyboard || !isTextField(add))
  const next = left[at] ?? left[at - 1] ?? (addable ? add : group)
  next?.focus({ preventScroll: true })
}
