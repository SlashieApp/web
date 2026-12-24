/**
 * The edges a phone keeps for itself, and its keyboard (FE-737).
 *
 * The site draws to the very edge of the screen (`viewportFit: 'cover'` in the
 * root layout), so whatever sits on an edge clears the phone's own parts
 * itself: the notch or island, the rounded corners and the home bar. All of
 * these are 0 on a laptop.
 */
export const safeArea = {
  top: 'env(safe-area-inset-top, 0px)',
  right: 'env(safe-area-inset-right, 0px)',
  bottom: 'env(safe-area-inset-bottom, 0px)',
  left: 'env(safe-area-inset-left, 0px)',
} as const

/**
 * Side padding of something as wide as the screen: its own `space`, or the
 * notch of a phone held sideways when that is wider. The same on both sides,
 * so what is centred stays centred. `space` is a CSS length or a token
 * reference (`{spacing.4}`).
 *
 * Page content has it already, in the `pageGutter` token. Never both.
 */
export const clearOfNotch = (space: string) =>
  `max(${space}, ${safeArea.left}, ${safeArea.right})`

/**
 * The space at one edge of the screen, in spacing steps on a phone (`base`) and
 * from a tablet up (`md`), or the phone's own part of that edge when it is
 * wider: `pl={clearOfEdge(safeArea.left, 4, 6)}`.
 */
export const clearOfEdge = (inset: string, base: number, md = base) => ({
  base: `max({spacing.${base}}, ${inset})`,
  md: `max({spacing.${md}}, ${inset})`,
})

/**
 * Set on `<html>` by `watchKeyboard`: how much of the window's foot the
 * on-screen keyboard covers. Safari on an iPhone lays the keyboard over the
 * page, so a bar pinned to the foot has to rise by it. Chrome on Android makes
 * the page shorter instead (`interactiveWidget` in the root layout), so there
 * it stays unset and nothing moves twice.
 */
export const KEYBOARD_VAR = '--rs-kb'

/** What the keyboard covers, 0 with none: the `bottom` of a bar pinned to the foot. */
export const keyboardInset = `var(${KEYBOARD_VAR}, 0px)`

/**
 * On `<html>` while an on-screen keyboard is open, on an iPhone and on
 * Android. `tight` when it leaves too little of the screen for a pinned bar
 * as well (a phone held sideways).
 */
export const KEYBOARD_OPEN_ATTR = 'data-rs-keyboard'

/** For `css`: this element while the on-screen keyboard is open. */
export const WHILE_TYPING = `html[${KEYBOARD_OPEN_ATTR}] &`

/** For `css`: this element while the keyboard leaves room for the field alone. */
export const WHILE_TYPING_TIGHT = `html[${KEYBOARD_OPEN_ATTR}=tight] &`

/**
 * The foot of a pinned bar: `space` and, under it, the home bar. Not while the
 * keyboard covers the home bar, or a bar riding on it would have a gap below.
 */
export const aboveHomeBar = (space: string) =>
  `calc(${space} + max(0px, ${safeArea.bottom} - ${keyboardInset}))`

/** How far the usable screen ends above the window's foot: the home bar, or the keyboard. */
export const footInset = `max(${keyboardInset}, ${safeArea.bottom})`

/**
 * The height of the screen that is left above the keyboard. The `screen` size
 * token is the window without the browser's own bars (100dvh, or 100vh where a
 * browser has no dvh).
 */
export const SCREEN_ABOVE_KEYBOARD = `calc({sizes.screen} - ${keyboardInset})`

/** On a box as tall as {@link SCREEN_ABOVE_KEYBOARD}, for `watchKeyboard`. */
export const KEYBOARD_FRAME_ATTR = 'data-keyboard-frame'

/**
 * Spread on a frame one screen tall that scrolls inside (the app's shell, a
 * dialog, a drawer): it ends at the keyboard, so what is pinned to its foot
 * stays in view.
 */
export const keyboardFrame = {
  h: SCREEN_ABOVE_KEYBOARD,
  [KEYBOARD_FRAME_ATTR]: '',
} as const
