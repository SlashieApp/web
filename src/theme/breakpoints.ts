/**
 * Shared viewport split. Compact (phone + tablet) vs web/desktop is Chakra `lg`.
 *
 * Chakra v3 defaults `lg` at 1024px — not the older 62em / 992px token.
 * CSS media queries, JS width checks, and `lg:` props must all use this.
 *
 * Only the page's frame asks how wide the window is. A card, a form or a row
 * asks its own container (`@container`), because the same one sits in a page, a
 * panel and a sheet (FE-737).
 */
export const BREAKPOINT_PX = {
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const

export const TABLET_MIN_PX = BREAKPOINT_PX.md
export const WEB_MIN_PX = BREAKPOINT_PX.lg

/** The media queries say em, as Chakra's `lg:` says rem: both follow the reader's text size. */
const em = (px: number) => `${px / 16}em`

/** From 1024 — web / split. Use with `@media screen and ${WEB_MQ}`. */
export const WEB_MQ = `(width >= ${em(WEB_MIN_PX)})`

/** Below 1024 — phones and tablets. {@link WEB_MQ}'s other side, with no gap or overlap. */
export const COMPACT_MQ = `(width < ${em(WEB_MIN_PX)})`

/** From 768 — tablet+ (Chakra `md`). */
export const TABLET_MQ = `(width >= ${em(TABLET_MIN_PX)})`

/** Below 768 — phones. */
export const PHONE_MQ = `(width < ${em(TABLET_MIN_PX)})`

/** A phone held sideways, a small window, or an Android phone with its keyboard open. */
export const SHORT_MQ = '(height < 30em)'

/**
 * Too short to keep a panel's title and its buttons both pinned: a phone held
 * sideways, a page zoomed in to 400%. Not an upright phone with its keyboard
 * open: there the buttons stay above the keyboard.
 */
export const SHORT_PANEL_MQ =
  '(height < 24em) and (width >= 30em), (height < 17em)'

/** Too short to keep Find a worker's two rows of search on top of the results. */
export const SHORT_SEARCH_MQ = '(height < 22em)'

/** Too short to keep a profile's contact bar, its note and its button, at the foot. */
export const SHORT_CONTACT_MQ = '(height < 20em)'

/**
 * As small as a phone's screen, upright or on its side. No phone is 36em
 * (576px) wide upright; the smallest tablets are 600.
 */
export const PHONE_SCREEN_MQ = `(width < 36em) or (${SHORT_MQ} and ${COMPACT_MQ})`

/** Under this a form's dialog rises from the foot of the screen: an upright phone. */
export const SHEET_MQ = '(width < 30em)'

/** A finger is one of the ways in: small controls get a 44px target. */
export const TOUCH_MQ = '(any-pointer: coarse)'

/** A finger is the main way in, and types on the screen: a phone or a tablet. */
export const FINGER_MQ = '(pointer: coarse)'

/** A mouse or trackpad is the way in: the only time anything answers a hover. */
export const HOVER_MQ = '(hover: hover) and (pointer: fine)'

/** Explicit Chakra theme breakpoints so `lg:` cannot drift from JS/CSS. */
export const chakraBreakpoints = {
  sm: `${BREAKPOINT_PX.sm}px`,
  md: `${BREAKPOINT_PX.md}px`,
  lg: `${BREAKPOINT_PX.lg}px`,
  xl: `${BREAKPOINT_PX.xl}px`,
  '2xl': `${BREAKPOINT_PX['2xl']}px`,
} as const
