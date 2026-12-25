'use client'

import { Box, type BoxProps } from '@chakra-ui/react'
import { usePathname } from 'next/navigation'
import {
  type MutableRefObject,
  type ReactNode,
  type Ref,
  useCallback,
} from 'react'

import { WHILE_TYPING } from '@/theme/safeArea'
import { sdlMotion } from '@/theme/styles'

import { Header } from '../Header'
import {
  MOBILE_BOTTOM_NAV_CLEARANCE,
  MobileBottomNav,
} from '../MobileBottomNav'
import { SkipLink } from '../SkipLink/SkipLink'
import { MAIN_CONTENT_ID } from '../SkipLink/mainContent'

import { isMessagesScreen, shouldHideMobileNav } from './shouldHideMobileNav'
import { useHideHeaderOnScroll } from './useHideHeaderOnScroll'

type AppShellMainProps = BoxProps & {
  ref?: Ref<HTMLDivElement>
}

type AppShellBodyProps = {
  children: ReactNode
  mainProps?: AppShellMainProps
  hasSession?: boolean
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (!ref) return
  if (typeof ref === 'function') ref(node)
  else (ref as MutableRefObject<T | null>).current = node
}

/**
 * Classic `overflow-y: auto` scrollbars shrink the content box. The
 * marketplace map is `position: fixed` to the viewport, so that leftover
 * strip shows as a gap on the right of task detail. Overlay the pane
 * scrollbar so 100% children stay viewport-wide. Scrolling still works.
 */
const OVERLAY_PANE_SCROLLBAR_CSS = {
  scrollbarWidth: 'none',
  overflowAnchor: 'none',
  '&::-webkit-scrollbar': {
    width: 0,
    height: 0,
  },
} as const

/** The dock steps aside for the keyboard, and so does the room kept for it. */
const DOCK_AWAY_CSS = { [WHILE_TYPING]: { paddingBottom: 0 } }

/** Taller than the 56/64px header + borders so the open state does not clip. */
const HEADER_SLOT_MAX_H = '5rem'

const HEADER_HIDE_MOTION_CSS = {
  transitionProperty: 'max-height',
  transitionDuration: sdlMotion.duration.moderate,
  transitionTimingFunction: sdlMotion.easing.standard,
  '@media (prefers-reduced-motion: reduce)': {
    transitionDuration: '0ms',
  },
} as const

const HEADER_SLIDE_MOTION_CSS = {
  transitionProperty: 'transform',
  transitionDuration: sdlMotion.duration.moderate,
  transitionTimingFunction: sdlMotion.easing.standard,
  '@media (prefers-reduced-motion: reduce)': {
    transitionDuration: '0ms',
  },
} as const

/**
 * Header + scrolling main + optional mobile dock. Task detail hides the dock;
 * a conversation covers it, so there it stays mounted.
 */
export function AppShellBody({
  children,
  mainProps,
  hasSession = false,
}: AppShellBodyProps) {
  const pathname = usePathname() ?? ''
  const hideMobileNav = shouldHideMobileNav(pathname)
  const onMessages = isMessagesScreen(pathname)
  const { hidden, onScrollRootRef } = useHideHeaderOnScroll(hideMobileNav)
  const { ref: mainPropsRef, ...restMainProps } = mainProps ?? {}
  const onMainRef = useCallback(
    (node: HTMLDivElement | null) => {
      onScrollRootRef(node)
      assignRef(mainPropsRef, node)
    },
    [onScrollRootRef, mainPropsRef],
  )

  return (
    <>
      {/* The first tab stop (FE-541): past the header to the page. */}
      <SkipLink />
      <Box
        flexShrink={0}
        display={{ base: 'block', lg: 'contents' }}
        overflow={{ base: 'hidden', lg: 'visible' }}
        inert={hidden || undefined}
        data-header-hidden={hidden ? '' : undefined}
        css={HEADER_HIDE_MOTION_CSS}
        style={{ maxHeight: hidden ? 0 : HEADER_SLOT_MAX_H }}
      >
        <Box
          position="relative"
          zIndex={30}
          css={HEADER_SLIDE_MOTION_CSS}
          style={{
            transform: hidden ? 'translateY(-100%)' : 'translateY(0)',
          }}
        >
          <Header flexShrink={0} hasSession={hasSession} overflow="visible" />
        </Box>
      </Box>
      <Box
        as="main"
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        _focusVisible={{ outline: 'none' }}
        flex={1}
        minH={0}
        minW={0}
        overflowX="clip"
        overflowY="auto"
        position="relative"
        zIndex={0}
        css={hideMobileNav ? OVERLAY_PANE_SCROLLBAR_CSS : DOCK_AWAY_CSS}
        pb={
          hideMobileNav || onMessages
            ? 0
            : { base: MOBILE_BOTTOM_NAV_CLEARANCE, lg: 0 }
        }
        {...restMainProps}
        ref={onMainRef}
      >
        {children}
      </Box>
      {hideMobileNav && !onMessages ? null : (
        <MobileBottomNav covered={hideMobileNav} />
      )}
    </>
  )
}
