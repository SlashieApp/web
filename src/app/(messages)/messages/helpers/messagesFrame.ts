import { clearOfNotch, keyboardInset, safeArea } from '@/theme/safeArea'

/**
 * Side padding of a row, in steps of the spacing scale: `phone` below `lg`,
 * `desktop` from there. Below `lg` the inbox and the conversation are as wide
 * as the screen, so each row clears the notch of a phone held sideways itself
 * (the thread's sheet still reaches both edges). From `lg` the panel sits in
 * the page's gutters, which clear it already.
 */
export const rowPx = (phone: number, desktop = phone) => ({
  base: clearOfNotch(`{spacing.${phone}}`),
  lg: desktop,
})

/**
 * Bottom padding of the row at the foot of the conversation: `space`, or the
 * home bar where that is taller. While a keyboard covers the home bar the row
 * sits on the keyboard, `space` above it.
 */
export const lastRowPb = (space: number) =>
  `max({spacing.${space}}, ${safeArea.bottom} - ${keyboardInset})`

/** On the conversation's column, so that what is in it can ask {@link SHORT_THREAD}. */
export const threadColumn = {
  containerType: 'size',
  containerName: 'thread-column',
} as const

/**
 * For `css`, in the conversation: its column is under 480 tall, so the rows
 * above and below the messages take less of it. A phone held sideways, a phone
 * with its keyboard open, a page zoomed in. It asks the column because an
 * iPhone's keyboard makes only the column shorter, not the window.
 */
export const SHORT_THREAD = '@container thread-column (height < 30rem)'

/**
 * For `css`: {@link SHORT_THREAD} in two steps, for what changes at both. Under
 * 192 the header, the pin and the message box fill the column. The steps don't
 * overlap: Chakra sorts such rules by length, so the wider of two would win.
 */
export const SHORT_THREAD_STEPS = {
  short: '@container thread-column (12rem <= height < 30rem)',
  tight: '@container thread-column (height < 12rem)',
} as const
