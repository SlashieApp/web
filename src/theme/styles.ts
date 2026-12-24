import type { SystemStyleObject } from '@chakra-ui/react'

import { SHEET_MQ, TOUCH_MQ } from './breakpoints'

/**
 * SDL elevation scale (light mode): a hairline first, then the least shadow
 * that does the job, in ink at low alpha. `e3` and `e4` carry their own 1px
 * ring, so a surface that uses them has no border of its own. Dark mode prefers
 * a lighter surface + 1px border over heavy shadow; components handle that via
 * `border.default`.
 *
 *   e1  cards at rest (with a 1px `border.default`)
 *   e2  hover, raised
 *   e3  floating chrome, menus, popovers (ring, no border)
 *   e4  drawers, sheets (ring, no border)
 *   e5  dialogs
 */
export const sdlElevation = {
  e1: '0 1px 2px rgba(10, 21, 18, 0.04), 0 2px 10px rgba(10, 21, 18, 0.05)',
  e2: '0 2px 4px rgba(10, 21, 18, 0.05), 0 6px 16px rgba(10, 21, 18, 0.07)',
  e3: '0 0 0 1px rgba(10, 21, 18, 0.06), 0 8px 24px rgba(10, 21, 18, 0.08)',
  e4: '0 0 0 1px rgba(10, 21, 18, 0.04), 0 16px 40px rgba(10, 21, 18, 0.12)',
  e5: '0 25px 50px -12px rgba(10, 21, 18, 0.25)',
} as const

/**
 * Font stacks. `--font-geist` and `--font-geist-mono` are set on `<html>` by
 * next/font (`src/app/layout.tsx`), where Chakra resolves its font tokens.
 * Geist has no CJK glyphs, so zh-HK falls back to the system font.
 */
export const sdlFonts = {
  sans: 'var(--font-geist), "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'var(--font-geist-mono), "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace',
} as const

/**
 * SDL motion. Animate transform/opacity only; honor prefers-reduced-motion.
 *
 * Two speeds (Ryan, 30 Nov 2026; FE-620). Everyday feedback (press, hover,
 * selection, a toggle, a reveal, a menu) uses `instant` to `slow` and stays
 * under 300ms. Only something arriving or travelling may take longer, each on
 * the curve of the same name:
 * - `push`: a surface answering a tap (a dialog, a sheet, a pushed screen on
 *   a phone). Most of the move is over in the first 150ms; the rest settles.
 * - `arrive`: something arriving from nowhere (a toast, a new card).
 * - `travel`: something moving from one place to another (a list re-ordering).
 */
export const sdlMotion = {
  duration: {
    instant: '75ms',
    fast: '100ms',
    base: '150ms',
    moderate: '200ms',
    slow: '300ms',
    map: '500ms',
    travel: '400ms',
    push: '500ms',
    arrive: '800ms',
  },
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    decelerate: 'cubic-bezier(0, 0, 0, 1)',
    accelerate: 'cubic-bezier(0.3, 0, 1, 1)',
    /** Confirmation moments only (quote accepted, job closed). */
    emphasis: 'cubic-bezier(0.2, 0, 0, 1.2)',
    travel: 'cubic-bezier(0.45, 0, 0.1, 1)',
    push: 'cubic-bezier(0.3, 0.75, 0.1, 1)',
    arrive: 'cubic-bezier(0.25, 0.8, 0.25, 1)',
  },
} as const

/**
 * How a dialog's panel arrives and leaves (`ui/Modal`, `ui/ImagePreview`).
 * It answers a tap, so it comes in on `push`: an 8px rise that is nearly
 * opaque within 100ms, so the panel reads as solid while it moves. It leaves
 * quickly and stays mounted until the exit ends. Reduced motion: a plain
 * fade, nothing moves. Use with Chakra's `motionPreset="none"`.
 *
 * The entrance ends in the panel's own resting look, so it has no fill: once
 * it ends, `getAnimations()` is empty, which is how stories know the dialog
 * has settled. Only the exit holds its last frame, until the panel unmounts.
 */
export const sdlDialogMotion = {
  '&[data-state=open]': {
    animation: `sdl-dialog-in ${sdlMotion.duration.push} ${sdlMotion.easing.push}`,
  },
  // A leaving dialog takes no clicks, so a tap during the exit reaches the page.
  '&[data-state=closed]': {
    animation: `sdl-dialog-out ${sdlMotion.duration.moderate} ${sdlMotion.easing.accelerate} forwards`,
    pointerEvents: 'none',
  },
  '@keyframes sdl-dialog-in': {
    from: { opacity: 0, transform: 'translateY(8px) scale(0.98)' },
    '20%': { opacity: 1 },
    to: { opacity: 1, transform: 'translateY(0) scale(1)' },
  },
  '@keyframes sdl-dialog-out': {
    from: { opacity: 1, transform: 'translateY(0) scale(1)' },
    to: { opacity: 0, transform: 'translateY(4px) scale(0.99)' },
  },
  '@media (prefers-reduced-motion: reduce)': {
    '&[data-state=open]': {
      animation: `fade-in ${sdlMotion.duration.base} linear`,
    },
    '&[data-state=closed]': {
      animation: `fade-out ${sdlMotion.duration.base} linear forwards`,
    },
  },
} as const

/**
 * A form's dialog on a phone (`Modal` `sheetOnPhones`) comes from the foot of
 * the screen and leaves by it. Laid over {@link sdlDialogMotion}, whose times it
 * keeps. Reduced motion: the plain fade, as there.
 */
export const sdlDialogSheetMotion = {
  [`@media ${SHEET_MQ} and (prefers-reduced-motion: no-preference)`]: {
    '&[data-state=open]': { animationName: 'sdl-dialog-rise' },
    '&[data-state=closed]': { animationName: 'sdl-dialog-sink' },
  },
  '@keyframes sdl-dialog-rise': {
    from: { transform: 'translateY(100%)' },
    to: { transform: 'translateY(0)' },
  },
  '@keyframes sdl-dialog-sink': {
    from: { transform: 'translateY(0)' },
    to: { transform: 'translateY(100%)' },
  },
} as const

/** The scrim behind a dialog fades with it, on the tokens (not `ease`). */
export const sdlScrimMotion = {
  '&[data-state=open]': {
    animation: `fade-in ${sdlMotion.duration.slow} ${sdlMotion.easing.standard}`,
  },
  '&[data-state=closed]': {
    animation: `fade-out ${sdlMotion.duration.moderate} ${sdlMotion.easing.accelerate} forwards`,
    pointerEvents: 'none',
  },
  '@media (prefers-reduced-motion: reduce)': {
    '&[data-state=open], &[data-state=closed]': {
      animationDuration: sdlMotion.duration.base,
      animationTimingFunction: 'linear',
    },
  },
} as const

/** One step of the type scale. */
type SdlTypeStep = {
  fontSize: string
  lineHeight: string
  fontWeight: 400 | 500
  letterSpacing: string
  textTransform?: 'uppercase'
  /**
   * Size and line height on a phone (360 and narrower), for a title that grows
   * with the window: from there both rise in a straight line to `fontSize` and
   * `lineHeight` at 1280 (`fluid`).
   */
  phone?: { fontSize: string; lineHeight: string }
}

/**
 * SDL type scale: role → size / line height / weight / tracking (tone refresh,
 * Train 1). The page and marketing titles (`phone`) grow with the window; every
 * other size is fixed. Every heading is 500 and none is heavier. Prices, counts
 * and other figures are 600 with tabular figures where they are set, not in a
 * role.
 * Consumed by Chakra `textStyles` + docs. The eyebrow's colour is `text.subtle`,
 * set where it is used.
 */
export const sdlTypeScale = {
  'display-2xl': {
    fontSize: '72px',
    lineHeight: '72px',
    fontWeight: 500,
    letterSpacing: '-0.045em',
    phone: { fontSize: '44px', lineHeight: '46px' },
  },
  'display-xl': {
    fontSize: '56px',
    lineHeight: '58px',
    fontWeight: 500,
    letterSpacing: '-0.04em',
  },
  'display-lg': {
    fontSize: '44px',
    lineHeight: '48px',
    fontWeight: 500,
    letterSpacing: '-0.035em',
    phone: { fontSize: '34px', lineHeight: '41px' },
  },
  'heading-xl': {
    fontSize: '34px',
    lineHeight: '41px',
    fontWeight: 500,
    letterSpacing: '-0.03em',
    phone: { fontSize: '28px', lineHeight: '34px' },
  },
  'heading-lg': {
    fontSize: '24px',
    lineHeight: '30px',
    fontWeight: 500,
    letterSpacing: '-0.02em',
  },
  'heading-md': {
    fontSize: '20px',
    lineHeight: '26px',
    fontWeight: 500,
    letterSpacing: '-0.015em',
  },
  'heading-sm': {
    fontSize: '18px',
    lineHeight: '24px',
    fontWeight: 500,
    letterSpacing: '-0.01em',
  },
  'text-lg': {
    fontSize: '18px',
    lineHeight: '28px',
    fontWeight: 400,
    letterSpacing: '0',
  },
  'text-md': {
    fontSize: '16px',
    lineHeight: '24px',
    fontWeight: 400,
    letterSpacing: '0',
  },
  'text-sm': {
    fontSize: '14px',
    lineHeight: '21px',
    fontWeight: 400,
    letterSpacing: '0',
  },
  'text-xs': {
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 500,
    letterSpacing: '0',
  },
  'label-md': {
    fontSize: '14px',
    lineHeight: '17px',
    fontWeight: 500,
    letterSpacing: '0',
  },
  'label-sm': {
    fontSize: '12px',
    lineHeight: '14px',
    fontWeight: 500,
    letterSpacing: '0.02em',
  },
  eyebrow: {
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 500,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  'mono-sm': {
    fontSize: '14px',
    lineHeight: '21px',
    fontWeight: 500,
    letterSpacing: '0',
  },
} as const satisfies Record<string, SdlTypeStep>

/** SDL spacing scale (px), 4px base. Mirrors Chakra default spacing tokens. */
export const sdlSpace = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
  24: 96,
} as const

/**
 * SDL form spacing (FE-481): one set of gaps for every form. The keys and
 * values are the same in the Expo app (`src/theme/spacing.ts`); the spec is the
 * wiki note Foundations-Form-Spacing. Every value sits on the 4px scale above.
 * Gaps are measured between the visible edges of the elements, so a hit area
 * larger than its visual (a checkbox row, an inline link) adds no space.
 *
 * `chakraSystem` exposes them as Chakra tokens: the gaps as `spacing.form.*`
 * (`gap="form.fieldGap"`) and the height as `sizes.form.controlHeight`
 * (`minH="form.controlHeight"`). Components and screens read the token, never
 * a step or a px for a form gap.
 */
export const formSpace = {
  /** A form title and its subtitle or description. */
  titleToSubtitle: 8,
  /** The header block and the first field (or first block). */
  headerToBody: 24,
  /** A label and its control (input, select, checkbox group, composite field). */
  labelToControl: 8,
  /** One field group and the next, including checkbox rows, Turnstile and form-level notes or errors. */
  fieldGap: 20,
  /** A control and its helper, error or inline link ("Forgot password?"). */
  controlToHelper: 4,
  /** A helper and an error, when both show (helper first). */
  helperGap: 4,
  /** The last field (or its helper) and the main button. */
  bodyToAction: 20,
  /** The main button and the "Or continue with" divider. */
  actionToDivider: 24,
  /** The divider and the first alternative button. */
  dividerToAlternatives: 24,
  /** Stacked alternative or secondary buttons (Google and Apple; Continue and Resend). */
  alternativesGap: 8,
  /** One section and the next in a long form (no dividing lines). */
  sectionGap: 32,
  /** A section title and its first field. */
  sectionTitleToField: 12,
  /** Fields side by side (Min and Max, From and To, First and Last name). */
  inlineGap: 12,
  /** Fields, main buttons and the Google and Apple buttons in forms. */
  controlHeight: 48,
} as const

/**
 * A bar pinned to the foot of a scroller (a step flow's Back and Continue, a
 * drawer's Cancel and Save): a form control tall button and 16 below it, no
 * padding above.
 */
export const pinnedBarHeight = formSpace.controlHeight + 16

/**
 * How far above a pinned bar a control that takes keyboard focus must stop
 * (WCAG 2.4.11, Focus Not Obscured): the bar and the 20 (`bodyToAction`) the
 * last field keeps from it at rest. It is the `scroll-padding-bottom` of
 * whatever scrolls under the bar.
 */
export const pinnedBarClearance = pinnedBarHeight + formSpace.bodyToAction

export type FormSpaceKey = keyof typeof formSpace

/** Every `formSpace` key that is a gap (all but the control height). */
export type FormGapKey = Exclude<FormSpaceKey, 'controlHeight'>

/**
 * Helper copy under a field. Its line height is compact (20px, the label's own)
 * where Chakra's `tall` would be 22.75px, so the 4px under the control reads as
 * 4. The error line (12/16) is already compact.
 */
export const formHelperTextStyle = {
  fontSize: 'sm',
  lineHeight: '20px',
  color: 'text.muted',
} as const satisfies SystemStyleObject

/**
 * The description under a dialog or drawer title (`Modal`, `Drawer`): muted,
 * 14px, the same in both so the title block reads alike. It sits
 * `formSpace.titleToSubtitle` (8) under the title; the body copy that follows
 * the header is a different thing.
 */
export const overlayDescriptionStyle = {
  color: 'text.muted',
  fontSize: 'sm',
  lineHeight: 'tall',
  fontWeight: 500,
} as const satisfies SystemStyleObject

/** The smallest pointer target (px) of any control: the house touch target. */
export const minHitArea = 44

/** The style props of {@link hitAreaGrowth}: spread them on the control. */
export type HitAreaGrowth = {
  pt?: string
  pb?: string
  mt?: string
  mb?: string
}

/**
 * Grows the pointer target of a short control (an inline link, a checkbox row)
 * to {@link minHitArea} without adding visible space: padding, and an equal
 * negative margin that takes it back. The control keeps its layout height, so
 * every gap measured between visible edges stays what the spec says, and the
 * target reaches into the gaps around it.
 *
 * `visualHeight` is the control's own height (px). `above` is how far the
 * target may reach up; the rest goes below. It defaults to half the extra
 * (a checkbox row grows evenly). A link under its field sets it to
 * `controlToHelper`, so the target stops at the field's edge instead of
 * covering the field. `below` caps the reach down.
 *
 * A later sibling is hit first, so two targets that share a gap must not
 * overlap, or the one above loses the overlap. Rows `gap` apart each take half
 * of it: `hitAreaGrowth(20, gap / 2, gap / 2)`. When the gap is short, the
 * target is under 44 by what it lacks (two 20px rows 8 apart are 28 each).
 * A run of rows 20 apart can all be 44 when the ends take the free gap outside
 * the run: 16 and 8, 12 and 12, 8 and 16 (`checkboxRunReach`).
 */
export function hitAreaGrowth(
  visualHeight: number,
  above?: number,
  below?: number,
): HitAreaGrowth {
  const extra = Math.max(0, minHitArea - visualHeight)
  if (extra === 0) return {}
  const up = Math.min(extra, above ?? extra / 2)
  const down = Math.min(extra - up, below ?? extra)
  return { pt: `${up}px`, pb: `${down}px`, mt: `${-up}px`, mb: `${-down}px` }
}

const STAGGER_STEP_MS = 40
const STAGGER_MAX = 6

/**
 * A list of cards arriving (FE-258; motion group D): each child fades in and
 * rises 4px, 40ms apart, as it is first put on the page. Put it on the stack
 * or grid that holds the cards. For cards only: dense rows opened many times
 * a day (the inbox, My tasks) arrive at once. Reduced motion turns it off.
 */
export const sdlStaggerChildrenCss = {
  '& > *': {
    transitionProperty: 'opacity, transform',
    transitionDuration: sdlMotion.duration.base,
    transitionTimingFunction: sdlMotion.easing.standard,
    '@starting-style': { opacity: 0, transform: 'translateY(4px)' },
  },
  ...Object.fromEntries(
    Array.from({ length: STAGGER_MAX - 1 }, (_, i) => [
      `& > *:nth-child(${i + 2})`,
      { transitionDelay: `${(i + 1) * STAGGER_STEP_MS}ms` },
    ]),
  ),
  '@media (prefers-reduced-motion: reduce)': {
    '& > *': {
      transition: 'none',
      '@starting-style': { opacity: 1, transform: 'none' },
    },
  },
} as SystemStyleObject

/**
 * Grows the pointer target of a filled control (a chip, a pill) to
 * {@link minHitArea} without changing how it looks: an invisible layer,
 * centred on it, that is at least 44 tall. Padding would grow the fill, so
 * {@link hitAreaGrowth} is for unfilled controls only. The same caution
 * applies: a later sibling is hit first where two targets overlap.
 */
export const hitAreaOverlayCss: SystemStyleObject = {
  position: 'relative',
  _before: {
    content: '""',
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: '100%',
    minHeight: `${minHitArea}px`,
    transform: 'translateY(-50%)',
  },
}

/**
 * The same for a finger only, and for a control that may be narrow as well as
 * short: at least 44 by 44 round its middle, and nothing it draws changes. With
 * a mouse the target stays the control itself. The control has to be positioned
 * (`position: relative`; a `Button` is). Not for a control inside a strip that
 * scrolls sideways: the layer would let the strip scroll up and down.
 */
export const touchTargetCss: SystemStyleObject = {
  [`@media ${TOUCH_MQ}`]: {
    _before: {
      content: '""',
      position: 'absolute',
      top: '50%',
      left: '50%',
      width: '100%',
      height: '100%',
      minWidth: `${minHitArea}px`,
      minHeight: `${minHitArea}px`,
      transform: 'translate(-50%, -50%)',
    },
  },
}

/** SDL radii (px). */
export const sdlRadii = {
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  full: 9999,
} as const

/**
 * Shared card / overlay recipe. Resting cards, map chrome, auth panels, and
 * dashboard blocks all use this — do not invent a second radius or shadow.
 *
 *   rest     none — task/auth/dashboard cards on the page canvas are flat: the
 *                   hairline alone holds them (FE-673, the Log in look)
 *   raised   e1   — hover on a clickable card
 *   overlay  e3   — floating map chrome (filters, empty state, search loader)
 */
export const sdlCard = {
  radius: 'lg',
  shadow: 'none',
  raisedShadow: 'e1',
  overlayShadow: 'e3',
} as const

/** The flat card: a hairline and no shadow. Spread onto Box when `<Card>` is not the host. */
export const sdlCardSurface: SystemStyleObject = {
  bg: 'bg.surface',
  borderWidth: '1px',
  borderColor: 'border.default',
  borderRadius: sdlCard.radius,
  boxShadow: sdlCard.shadow,
}

/**
 * Prices, counts and other figures: weight 600 with tabular figures. Spread it
 * onto the `Text` that holds the number.
 */
export const sdlFigure = {
  fontWeight: 600,
  fontVariantNumeric: 'tabular-nums',
} as const satisfies SystemStyleObject

/**
 * The eyebrow: a small uppercase label above a heading (12/16, 500, +0.08em),
 * in `text.subtle`. The `eyebrow` text style cannot carry a colour.
 */
export const sdlEyebrow = {
  textStyle: 'eyebrow',
  color: 'text.subtle',
} as const satisfies SystemStyleObject

/**
 * Support-copy colors on dark surfaces that must meet WCAG AA on their paired
 * surfaces. `chakraSystem` semantic tokens consume these; do not re-type the
 * hex. (Light support copy is the `text.subtle` role: `#6B6B74`, AA on white,
 * `#FAFAFA` and `#F4F4F5`.)
 */
export const sdlTextAa = {
  /** ≥4.5:1 on `bg.inverted` / `bg.invertedSurface`. */
  invertedMuted: '#D4D4D8',
  onBrandMuted: 'rgba(255, 255, 255, 0.88)',
  onBrandSubtle: 'rgba(255, 255, 255, 0.82)',
} as const

/**
 * Portalled overlays (Modal / Drawer / ReportDialog) must sit above Header
 * (30), the mobile dock (40), and dropdowns (50). #217 dropped this and the
 * report scrim lost to page chrome.
 */
export const APP_OVERLAY_Z_INDEX = 1400 as const

/** Keyboard `:focus-visible` mirrors mouse `:hover`; suppress default focus ring. */
export const focusRingless = {
  outline: 'none',
  boxShadow: 'none',
} as const

export function focusVisibleMatchesHover(
  hover: SystemStyleObject,
): Pick<SystemStyleObject, '_focus' | '_focusVisible'> {
  return {
    _focus: focusRingless,
    _focusVisible: { ...hover, ...focusRingless },
  }
}

/**
 * SDL visible focus ring: 2px ring + 2px offset using `border.focus`.
 * Used by interactive atoms for WCAG 2.2 AA focus visibility.
 */
export const sdlFocusRing: SystemStyleObject = {
  outline: '2px solid',
  outlineColor: 'border.focus',
  outlineOffset: '2px',
}

/**
 * Props for the label of a link or button whose pointer target is grown by
 * {@link hitAreaGrowth}. The growth is padding, so the control's own outline
 * would be drawn around the whole 44px box, with the text in its top half. Put
 * the text in a child with these props and spread
 * {@link hitAreaLinkFocusRing} on the control: the ring hugs the visible line.
 */
export const hitAreaLabel = {
  'data-hit-area-label': '',
  display: 'inline-block',
  borderRadius: 'sm',
} as const

/** Spread on the control that holds a {@link hitAreaLabel}: its focus ring moves to the label. */
export const hitAreaLinkFocusRing: SystemStyleObject = {
  _focusVisible: {
    outline: 'none',
    '& > [data-hit-area-label]': sdlFocusRing,
  },
}

/**
 * The search pill (`Input pill`), one of the two fields that are a box (the
 * other is a chat's {@link messageBoxField}): a 1px `border.strong` hairline
 * and no shadow; the border steps to `border.hover`.
 */
export const formControlShellInteraction = {
  transitionProperty: 'border-color, box-shadow',
  transitionDuration: sdlMotion.duration.moderate,
  _hover: {
    borderColor: 'border.hover',
  },
  _focusWithin: {
    borderColor: 'border.focus',
    boxShadow: '0 0 0 2px var(--chakra-colors-border-focus)',
  },
} satisfies SystemStyleObject

/**
 * Every form field is an underline field (FE-668 on Log in, FE-672 for the
 * whole library): no box, a 1px `border.strong` rule under the text. Focus
 * thickens the rule to 2 in the focus colour (the second pixel is a shadow,
 * so nothing moves). This is the shell of `Input`, `Select` and the date
 * field, whose native control sits inside it.
 */
export const formControlUnderlineShell = {
  borderRadius: 0,
  borderWidth: 0,
  borderBottomWidth: '1px',
  borderColor: 'border.strong',
  bg: 'transparent',
  transitionProperty: 'border-color, box-shadow',
  transitionDuration: sdlMotion.duration.moderate,
  _hover: {
    borderColor: 'border.hover',
  },
  _focusWithin: {
    borderColor: 'border.focus',
    boxShadow: '0 1px 0 0 var(--chakra-colors-border-focus)',
  },
} satisfies SystemStyleObject

/**
 * The message box in a chat (FE-703): rounded, so it reads as a place to write
 * to someone and not as a form. Only a chat uses it: every field in a form
 * keeps the underline. One line is 44 tall, and it stays rounded as it grows.
 * Focus thickens the edge to 2, as it does the underline.
 */
export const messageBoxField = {
  borderWidth: '1px',
  borderRadius: '22px',
  borderColor: 'border.strong',
  bg: 'bg.surface',
  px: 4,
  py: '11px',
  _hover: {
    borderColor: 'border.hover',
  },
  _focusVisible: {
    borderColor: 'border.focus',
    outline: 'none',
    boxShadow: '0 0 0 1px var(--chakra-colors-border-focus)',
  },
} satisfies SystemStyleObject

/** Native field inside a bordered shell — ring handled by the shell. */
export const formControlFieldRingless = {
  outline: 'none',
  fontSize: '16px',
  _focus: focusRingless,
  _focusVisible: focusRingless,
} satisfies SystemStyleObject

/** Error border treatment shared by form controls when `invalid`. */
export const formControlInvalidBorder = {
  borderColor: 'status.danger.solid',
  _hover: { borderColor: 'status.danger.solid' },
} satisfies SystemStyleObject

/** Error border for the search pill ({@link formControlShellInteraction}). */
export function formControlInvalidShellStyles(
  invalid: boolean,
): SystemStyleObject {
  if (!invalid) return {}
  return {
    ...formControlInvalidBorder,
    _focusWithin: {
      borderColor: 'status.danger.solid',
      boxShadow: '0 0 0 2px var(--chakra-colors-status-danger-solid)',
    },
  }
}

/** Error rule for an underline field ({@link formControlUnderlineShell}). */
export function formControlInvalidUnderlineStyles(
  invalid: boolean,
): SystemStyleObject {
  if (!invalid) return {}
  return {
    ...formControlInvalidBorder,
    _focusWithin: {
      borderColor: 'status.danger.solid',
      boxShadow: '0 1px 0 0 var(--chakra-colors-status-danger-solid)',
    },
  }
}

/** Error rule for standalone underline fields (`Textarea`, `OtpInput`). */
export function formControlInvalidFieldStyles(
  invalid: boolean,
): SystemStyleObject {
  if (!invalid) return {}
  return {
    ...formControlInvalidBorder,
    _focusVisible: {
      borderColor: 'status.danger.solid',
      boxShadow: '0 1px 0 0 var(--chakra-colors-status-danger-solid)',
      outline: 'none',
    },
  }
}

/**
 * A disabled underline field: a lighter, dashed rule (not colour alone) and
 * no hover or focus change.
 */
export const formControlUnderlineDisabled = {
  borderColor: 'border.default',
  borderBottomStyle: 'dashed',
  boxShadow: 'none',
  cursor: 'not-allowed',
  _hover: { borderColor: 'border.default' },
} satisfies SystemStyleObject

/**
 * Pointer-down scale for Button, IconButton, interactive Card, and the mobile
 * dock. Same `:active` transform idea as Thumbnail / Logo, at the Apple press
 * size: 0.97 over 100ms. Color, shadow, and focus rings stay on the caller.
 * Disabled controls are excluded. Reduced motion drops the scale entirely.
 */
export const SDL_PRESS_SCALE = 'scale(0.97)' as const

const PRESS_ACTIVE_SELECTOR =
  '&:active:not(:disabled):not([data-disabled]):not([aria-disabled="true"]):not([data-loading])'

const REDUCED_MOTION_QUERY = '@media (prefers-reduced-motion: reduce)'

/**
 * Append a 100ms transform timing to an existing color/shadow transition.
 * `transform` is listed once, last, so a caller can keep its own durations.
 */
export function sdlTransitionWithPress(
  properties: string,
  colorDuration: string = sdlMotion.duration.moderate,
  easing: string = sdlMotion.easing.standard,
): SystemStyleObject {
  const list = [
    ...new Set(
      properties
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part.length > 0 && part !== 'transform'),
    ),
    'transform',
  ]

  return {
    transformOrigin: 'center',
    transitionProperty: list.join(', '),
    transitionDuration: list
      .map((property) =>
        property === 'transform' ? sdlMotion.duration.fast : colorDuration,
      )
      .join(', '),
    transitionTimingFunction: list.map(() => easing).join(', '),
  }
}

/** `:active` scale. `target` scales a descendant (nav tile) instead of the hit area. */
export function sdlPressActiveCss(target?: string): SystemStyleObject {
  const selector = target
    ? `${PRESS_ACTIVE_SELECTOR} ${target}`
    : PRESS_ACTIVE_SELECTOR

  // Computed selectors are valid Chakra `css` keys (`&…`, `@media …`) but
  // too wide for `SystemStyleObject`'s selector map, so the object is asserted.
  return {
    [selector]: {
      transform: SDL_PRESS_SCALE,
      transformOrigin: 'center',
    },
    [REDUCED_MOTION_QUERY]: {
      [selector]: { transform: 'none' },
    },
  } as SystemStyleObject
}

/**
 * Merge press-scale onto a `css` prop. An existing reduced-motion block is
 * kept and extended so caller rules are not replaced.
 */
export function mergeSdlPressCss(
  css?: SystemStyleObject | readonly SystemStyleObject[] | null,
  target?: string,
): SystemStyleObject {
  const press = sdlPressActiveCss(target)
  const layers = (Array.isArray(css) ? css : [css]).filter(
    (layer): layer is SystemStyleObject =>
      layer != null && typeof layer === 'object',
  )
  const base: SystemStyleObject = {}
  for (const layer of layers) Object.assign(base, layer)
  const baseMedia = base[REDUCED_MOTION_QUERY]
  const pressMedia = press[REDUCED_MOTION_QUERY]
  const media =
    baseMedia &&
    pressMedia &&
    typeof baseMedia === 'object' &&
    typeof pressMedia === 'object'
      ? { [REDUCED_MOTION_QUERY]: { ...baseMedia, ...pressMedia } }
      : null

  return {
    ...base,
    ...press,
    ...media,
  }
}

/**
 * Standalone underline field (`Textarea`, an `OtpInput` cell): the native
 * control carries the rule itself, as {@link formControlUnderlineShell} does
 * for a shell.
 */
export const formControlFieldInteraction = {
  outline: 'none',
  fontSize: '16px',
  borderRadius: 0,
  borderWidth: 0,
  borderBottomWidth: '1px',
  borderColor: 'border.strong',
  bg: 'transparent',
  transitionProperty: 'border-color, box-shadow',
  transitionDuration: sdlMotion.duration.moderate,
  _hover: {
    borderColor: 'border.hover',
  },
  _focus: focusRingless,
  _focusVisible: {
    borderColor: 'border.focus',
    outline: 'none',
    boxShadow: '0 1px 0 0 var(--chakra-colors-border-focus)',
  },
} satisfies SystemStyleObject
