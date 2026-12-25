import { COMPACT_DETAIL_HERO_H } from '@/app/(task)/helpers/marketplaceMap/overlay/config'

/**
 * Desktop map show-through above the sticky chrome: ~26% of the window,
 * never shorter than 6rem so the pin still has a band on short screens.
 */
export const TASK_DETAIL_DESKTOP_MAP_SPACER = 'max(6rem, 26dvh)' as const

/**
 * Tab body fills the leftover viewport under the map hero (screen − map min-H).
 */
export const TASK_DETAIL_TAB_BODY_MIN_H = {
  base: `calc({sizes.screen} - ${COMPACT_DETAIL_HERO_H.base})`,
  md: `calc({sizes.screen} - ${COMPACT_DETAIL_HERO_H.md})`,
  lg: `calc({sizes.screen} - ${TASK_DETAIL_DESKTOP_MAP_SPACER})`,
} as const

/**
 * The big task title shows this many lines; a longer one ends with an
 * ellipsis and is a toggle that shows all of it (FE-465).
 */
export const TASK_TITLE_MAX_LINES = 3

/**
 * Task detail blocks: panels on desktop, flush on the page below `lg`. The
 * panels are Home's (FE-524): a hairline, 16px corners and no shadow.
 */
export const TASK_DETAIL_SECTION_CARD = {
  layout: 'section',
  borderRadius: 'xl',
  boxShadow: 'none',
} as const
