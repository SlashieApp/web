import { FINGER_MQ } from '@/theme/breakpoints'
import {
  KEYBOARD_FRAME_ATTR,
  KEYBOARD_OPEN_ATTR,
  KEYBOARD_VAR,
} from '@/theme/safeArea'
import { showFieldMessage } from './showFieldMessage'

/**
 * A keyboard is taller than this. What a browser hides as you scroll, and the
 * strip an iPad shows with a real keyboard, are shorter.
 */
const KEYBOARD_MIN_PX = 120

/** With less of the screen left than this, a pinned bar would take a third of it. */
const TIGHT_PX = 192

export type ScreenReading = {
  /** The window. On an iPhone it keeps its height while the keyboard is open. */
  windowHeight: number
  /** Its height with no keyboard: Android makes the window shorter for one. */
  fullHeight: number
  /** The part of the window the browser shows (`visualViewport`). */
  visible: { height: number; top: number; scale: number } | null
  /** A text field has the focus, on a screen used with a finger. */
  typingByTouch: boolean
}

export type KeyboardState = {
  open: boolean
  /** The keyboard leaves room for the field alone. */
  tight: boolean
  /** How much of the window's foot the keyboard covers, in px. */
  covers: number
}

/** Zoomed in with two fingers: the browser shows less of the page for that alone. */
export const isZoomedIn = (scale = 1) => Math.abs(scale - 1) > 0.01

/** Whether the on-screen keyboard is open, and what it covers. Pure. */
export function keyboardState({
  windowHeight,
  fullHeight,
  visible,
  typingByTouch,
}: ScreenReading): KeyboardState {
  const over =
    visible && !isZoomedIn(visible.scale) ? windowHeight - visible.height : 0
  if (visible && over > KEYBOARD_MIN_PX) {
    // iPhone: the keyboard lies over the window. Safari may also have slid the
    // page up to show the field, and then it covers that much less of it.
    const covers = Math.max(0, Math.round(over - Math.max(0, visible.top)))
    return { open: true, tight: visible.height < TIGHT_PX, covers }
  }
  // Android: the window itself got shorter.
  const open = typingByTouch && fullHeight - windowHeight > KEYBOARD_MIN_PX
  return { open, tight: open && windowHeight < TIGHT_PX, covers: 0 }
}

const NOT_TYPED =
  ':not([type="button"], [type="checkbox"], [type="color"], [type="file"], [type="image"], [type="radio"], [type="range"], [type="reset"], [type="submit"])'

/** A field that opens the keyboard. */
export function isTextField(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    (element.isContentEditable ||
      element.matches(`input${NOT_TYPED}:not([readonly]), textarea`))
  )
}

/**
 * Reports the on-screen keyboard on `<html>` (`theme/safeArea`), for the bars
 * that ride above it and the ones that step aside. Runs once, for the whole
 * site. Returns its clean-up.
 */
export function watchKeyboard(): () => void {
  const root = document.documentElement
  const visual = window.visualViewport
  const finger = window.matchMedia(FINGER_MQ)
  let width = window.innerWidth
  let height = window.innerHeight
  let fullHeight = height
  let frame = 0
  let last = ''

  const update = () => {
    frame = 0
    const field = document.activeElement
    const typing = isTextField(field)
    const turned = window.innerWidth !== width
    const grew = window.innerHeight - height > KEYBOARD_MIN_PX
    width = window.innerWidth
    height = window.innerHeight
    // With no field in focus there is no keyboard, and none is left when the
    // window grows by one. Turned with the keyboard open, the full height is
    // not known: it counts as open until one of those says otherwise.
    if (!typing || (grew && !turned)) fullHeight = height
    else if (turned)
      fullHeight = root.hasAttribute(KEYBOARD_OPEN_ATTR)
        ? Number.POSITIVE_INFINITY
        : height
    else fullHeight = Math.max(fullHeight, height)

    const { open, tight, covers } = keyboardState({
      windowHeight: height,
      fullHeight,
      visible: visual && {
        height: visual.height,
        top: visual.offsetTop,
        scale: visual.scale,
      },
      typingByTouch: typing && finger.matches,
    })

    // A frame one screen tall (Messages, a sheet) gets shorter for the keyboard
    // by itself. Safari slides the whole page up as well, and the frame's
    // header off the screen: slide it back. Only where the page cannot scroll,
    // so no one loses their place.
    const framed =
      open &&
      typing &&
      field.closest(`[${KEYBOARD_FRAME_ATTR}]`) != null &&
      root.scrollHeight <= height + 1
    const slid = (visual?.offsetTop ?? 0) > 0 || window.scrollY > 0
    if (framed && slid)
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })

    const now = `${open}${tight}${covers}`
    if (now === last) return
    last = now
    if (covers > 0) root.style.setProperty(KEYBOARD_VAR, `${covers}px`)
    else root.style.removeProperty(KEYBOARD_VAR)
    if (open) root.setAttribute(KEYBOARD_OPEN_ATTR, tight ? 'tight' : '')
    else root.removeAttribute(KEYBOARD_OPEN_ATTR)

    // The frame round the field got shorter: keep the field in view, with what
    // is wrong with it.
    if (framed) {
      requestAnimationFrame(() => {
        if (document.activeElement !== field) return
        field.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        showFieldMessage(field)
      })
    }
  }
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }

  visual?.addEventListener('resize', queue)
  visual?.addEventListener('scroll', queue)
  window.addEventListener('resize', queue)
  document.addEventListener('focusin', queue)
  document.addEventListener('focusout', queue)
  return () => {
    cancelAnimationFrame(frame)
    visual?.removeEventListener('resize', queue)
    visual?.removeEventListener('scroll', queue)
    window.removeEventListener('resize', queue)
    document.removeEventListener('focusin', queue)
    document.removeEventListener('focusout', queue)
    root.style.removeProperty(KEYBOARD_VAR)
    root.removeAttribute(KEYBOARD_OPEN_ATTR)
  }
}
