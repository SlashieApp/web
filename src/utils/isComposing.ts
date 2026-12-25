import type { KeyboardEvent } from 'react'

/**
 * Whether a key belongs to the word being written, as with a Chinese keyboard:
 * its Enter takes the word and must not send or add anything. Safari ends the
 * word first and then sends the key, so there only the old key code tells.
 */
export function isComposing(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229
}
