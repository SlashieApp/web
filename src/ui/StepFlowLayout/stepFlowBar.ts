import { COOKIE_BANNER_HEIGHT_VAR } from '@/app/cookieBannerLayout'
import { KEYBOARD_OPEN_ATTR, footInset } from '@/theme/safeArea'
import { pinnedBarClearance } from '@/theme/styles'

/**
 * The attribute a step flow's pinned Back and Continue bar carries, so
 * `globals.css` can give `<html>` room for it while it is on the page.
 */
export const STEP_FLOW_BAR_ATTR = 'data-step-flow-bar'

/**
 * The bottom scroll padding `globals.css` gives `<html>` while a step flow's
 * bar is on the page (WCAG 2.4.11 Focus Not Obscured). On a phone the page
 * scrolls under the bar, so a field or chip that takes keyboard focus would
 * stop behind it. The padding is the bar and the 20 the last field keeps from
 * it (`pinnedBarClearance`), plus what the bar itself stands on (the home bar,
 * or an iPhone's keyboard), plus the cookie banner's room (0 when it is
 * closed).
 */
export const STEP_FLOW_BAR_SCROLL_PADDING = `calc(var(${COOKIE_BANNER_HEIGHT_VAR}, -16px) + 16px + ${pinnedBarClearance}px + ${footInset})`

/**
 * Where the padding applies: while a bar is on the page, but not while focus is
 * in it. The bar sits inside the padded foot of the scroll, so focusing one of
 * its buttons (a press on Continue, a Tab to Back) would otherwise scroll the
 * page to its end to bring the button "above" the padding. And not while a
 * phone on its side has its keyboard open: the bar is not pinned then.
 */
export const STEP_FLOW_BAR_SELECTOR = `html:not([${KEYBOARD_OPEN_ATTR}="tight"]):has([${STEP_FLOW_BAR_ATTR}]):not(:has([${STEP_FLOW_BAR_ATTR}]:focus-within))`

/** The rule, as `globals.css` has it: stories inject it, since they do not load `globals.css`. */
export const STEP_FLOW_BAR_RULE = `${STEP_FLOW_BAR_SELECTOR} { scroll-padding-bottom: ${STEP_FLOW_BAR_SCROLL_PADDING}; }`
