'use client'

import {
  Box,
  DrawerBackdrop,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  type DrawerContentProps,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPositioner,
  DrawerRoot,
  DrawerTitle,
  HStack,
  Stack,
} from '@chakra-ui/react'
import {
  type ReactNode,
  type RefObject,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react'
import { createPortal } from 'react-dom'
import { LuX } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { SHORT_PANEL_MQ } from '@/theme/breakpoints'
import {
  WHILE_TYPING_TIGHT,
  aboveHomeBar,
  clearOfEdge,
  keyboardFrame,
  safeArea,
} from '@/theme/safeArea'
import {
  APP_OVERLAY_Z_INDEX,
  overlayDescriptionStyle,
  pinnedBarClearance,
} from '@/theme/styles'
import { useIsBrowser } from '@/utils/useIsBrowser'

import { Button } from '../Button'
import { IconButton as UiIconButton } from '../IconButton/IconButton'
import { DRAWER_BAR_ATTR } from './DrawerBar'
import bag from './i11n.json'
import { useDrawerSheet } from './useDrawerSheet'

/** The panel's side padding. One size on a phone, whatever its width, as in the app. */
const drawerGutterX = { base: 4, md: 6 } as const

/** Where a scroll to a focused control stops: above a pinned `DrawerBar`. */
const FOCUS_ABOVE_BAR = aboveHomeBar(`${pinnedBarClearance}px`)

/** The gutters. The edge of the screen the panel hangs from may have a notch. */
function drawerGutters(placement: DrawerPlacement) {
  const clearOf = (inset: string) =>
    clearOfEdge(inset, drawerGutterX.base, drawerGutterX.md)
  return {
    pl: placement === 'start' ? clearOf(safeArea.left) : drawerGutterX,
    pr: placement === 'end' ? clearOf(safeArea.right) : drawerGutterX,
  }
}

const DrawerNestingContext = createContext(false)
const DrawerCloseContext = createContext<(() => void) | null>(null)

/** True when rendering inside an open `@ui` Drawer panel (including portals). */
export function useInsideDrawer() {
  return useContext(DrawerNestingContext)
}

/** Close the nearest open `@ui` Drawer. No-op outside a drawer. */
export function useDrawerClose() {
  return useContext(DrawerCloseContext) ?? (() => {})
}

const OPEN_DIALOG =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'

function openDialogs(): Element[] {
  return [...document.querySelectorAll(OPEN_DIALOG)]
}

/**
 * Close a drawer from one of its items. The item may open a dialog in the
 * same tap: closing the drawer then would dismiss that dialog too (zag drops
 * layers opened above a closing one). So once React has rendered the tap,
 * wait for any dialog the tap opened to close first. `Dropdown` waits the
 * same way before it drops a hidden panel, which may hold that dialog.
 */
export function useCloseFromItem(close: () => void) {
  const watchRef = useRef<MutationObserver | null>(null)
  useEffect(() => () => watchRef.current?.disconnect(), [])

  return useCallback(() => {
    // Dialogs open before the tap (this drawer, anything under it) don't count.
    const before = new Set(openDialogs())
    const tapOpenedDialog = () => openDialogs().some((el) => !before.has(el))
    setTimeout(() => {
      if (!tapOpenedDialog()) {
        close()
        return
      }
      watchRef.current?.disconnect()
      const watch = new MutationObserver(() => {
        if (tapOpenedDialog()) return
        watch.disconnect()
        close()
      })
      watchRef.current = watch
      watch.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-state'],
      })
    }, 0)
  }, [close])
}

export const DRAWER_PANEL_MAX_W = 'lg' as const

export type DrawerPlacement = 'start' | 'end' | 'top' | 'bottom'

export type DrawerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full'

export type DrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
  placement?: DrawerPlacement
  size?: DrawerSize
  /** Footer button that closes the drawer; optional. */
  primaryActionLabel?: string
  onPrimaryAction?: () => void
  /**
   * A second footer button, left of the primary one (Clear, Reset). It runs
   * `onSecondaryAction`, then closes the drawer, like the primary. The two sit
   * `formSpace.inlineGap` (12) apart and the primary takes the rest of the row.
   * It needs a `primaryActionLabel`: the bar is the primary's.
   */
  secondaryActionLabel?: string
  onSecondaryAction?: () => void
  /**
   * The body ends in a bar of its own (a form's Cancel and Save, see
   * `DrawerBar`) that is pinned to the bottom while the body scrolls. The body
   * then adds no padding under it: the bar keeps its 16 below the buttons, and
   * the buttons do not move at the end of the scroll. Not for a drawer with
   * `primaryActionLabel`, whose bar is the frame's.
   */
  endsInBar?: boolean
  /** Optional responsive panel overrides for feature drawers/sheets. */
  contentProps?: DrawerContentProps
  /**
   * Where focus goes on close. Defaults to whatever had focus on open; pass
   * the opening button when a tap may not focus it (Safari on iPhone).
   */
  finalFocusEl?: () => HTMLElement | null
  /**
   * Render inside this element instead of over the page: the scrim and the
   * panel fill it (the Messages thread's sheet rises from the foot of the
   * conversation, over its composer, on phones and desktops alike). The
   * element must be positioned and clip its overflow.
   */
  container?: RefObject<HTMLElement | null>
  /**
   * A sheet that belongs to where the reader goes back to: if it is `open` as
   * the page arrives, it stands there at once. Opened later, it moves in as
   * always.
   */
  openOnArrival?: boolean
}

const scrollsAsOne = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 auto',
  minHeight: 0,
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  '& > .chakra-drawer__body': { flex: '1 0 auto', overflow: 'visible' },
} as const

/**
 * The title, the body and the buttons. The title and the buttons stay put while
 * the body scrolls between them. With no room for that (a phone on its side,
 * and the keyboard of an iPhone there, which leaves the window its height) they
 * scroll together, as one.
 */
const panelCss = {
  display: 'contents',
  [`@media ${SHORT_PANEL_MQ}`]: scrollsAsOne,
  [WHILE_TYPING_TIGHT]: scrollsAsOne,
} as const

const sheetMotionCss = {
  animation: 'none !important',
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none !important',
    transition: 'none !important',
  },
} as const

function SheetHandle() {
  return (
    <Box
      aria-hidden
      data-sheet-handle=""
      w="36px"
      h="4px"
      borderRadius="full"
      bg="border.strong"
      mx="auto"
      mb={3}
      flexShrink={0}
    />
  )
}

function drawerPanelRadius(placement: DrawerPlacement) {
  if (placement === 'end') return { borderLeftRadius: 'lg' }
  if (placement === 'start') return { borderRightRadius: 'lg' }
  if (placement === 'bottom') return { borderTopRadius: 'lg' }
  return { borderBottomRadius: 'lg' }
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  placement = 'start',
  size = 'md',
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  endsInBar = false,
  contentProps,
  finalFocusEl,
  container,
  openOnArrival = false,
}: DrawerProps) {
  const t = useI11n(bag)
  const radius = drawerPanelRadius(placement)
  const gutters = drawerGutters(placement)
  const isBrowser = useIsBrowser()
  const { present, setPanel, setBackdrop, touchAction } = useDrawerSheet({
    open,
    placement,
    onOpenChange,
    openOnArrival,
  })

  const overlay = (
    <>
      {/* Scrim: dim + blur the page behind the panel. Click + ESC close are
          handled by DrawerRoot, which also traps focus inside the panel.
          Opacity follows the finger; Chakra's fade keyframes are disabled. */}
      <DrawerBackdrop
        ref={setBackdrop}
        bg="bg.overlay"
        backdropFilter="blur(4px)"
        position={container ? 'absolute' : 'fixed'}
        inset="0"
        {...(container ? { w: 'full', h: 'full' } : {})}
        zIndex={APP_OVERLAY_Z_INDEX}
        css={sheetMotionCss}
      />
      <DrawerPositioner
        position={container ? 'absolute' : 'fixed'}
        inset="0"
        // The recipe sizes it to the screen (100vw by 100dvh): it ends at the
        // keyboard, and in a container it is the container's size instead.
        {...(container ? { w: 'full', h: 'full' } : keyboardFrame)}
        zIndex={APP_OVERLAY_Z_INDEX}
        {...(placement === 'bottom'
          ? { justifyContent: 'center', alignItems: 'flex-end' }
          : {})}
      >
        <DrawerContent
          colorPalette="green"
          bg="bg.surface"
          color="text.default"
          boxShadow="e4"
          display="flex"
          flexDirection="column"
          maxH="full"
          w="full"
          maxW={DRAWER_PANEL_MAX_W}
          {...(placement === 'bottom' || placement === 'top'
            ? { mx: 'auto' }
            : {
                ml: placement === 'end' ? 'auto' : undefined,
                mr: placement === 'start' ? 'auto' : undefined,
              })}
          {...radius}
          {...contentProps}
          ref={setPanel}
          touchAction={touchAction}
          css={{
            ...sheetMotionCss,
            '& input, & textarea, & select, & [role="slider"]': {
              touchAction: 'auto',
            },
          }}
        >
          <Box css={panelCss}>
            <DrawerHeader
              {...gutters}
              pt={
                placement === 'bottom' ? 4 : `max({spacing.4}, ${safeArea.top})`
              }
              pb={0}
              flexShrink={0}
            >
              {/* The header is a flex row: without `w="full"` this column shrinks
                to its text, and the handle centres over the title. */}
              <Stack gap={0} align="stretch" w="full">
                {placement === 'bottom' ? <SheetHandle /> : null}
                {/* The title and the description are `formSpace.titleToSubtitle`
                  apart, edge to edge. The 44px close button is taller than the
                  title, so its margins (-8) take it out of the row's height,
                  and the row's top padding (8) puts the title back where a
                  44px row had it: the description is 8 under the title text,
                  not 8 under a row with slack. */}
                <Stack gap="form.titleToSubtitle" align="stretch" w="full">
                  <HStack align="center" justify="space-between" gap={3} pt={2}>
                    <DrawerTitle
                      fontFamily="body"
                      fontSize="20px"
                      fontWeight={500}
                      letterSpacing="-0.015em"
                      color="text.default"
                      lineHeight="28px"
                      flex={1}
                      minW={0}
                    >
                      {title}
                    </DrawerTitle>
                    {/* Unstyled: Chakra floats the close button in the panel's
                      corner, which puts it above the title. Here it is in the
                      row, so the two centre on each other. */}
                    <DrawerCloseTrigger asChild unstyled>
                      <UiIconButton
                        aria-label={t.close}
                        // A bordered circle (FE-673) whose outer edge is the
                        // content's right edge, as the body's controls are.
                        variant="outline"
                        flexShrink={0}
                        minW="44px"
                        minH="44px"
                        my={-2}
                      >
                        <LuX size={20} strokeWidth={2} aria-hidden />
                      </UiIconButton>
                    </DrawerCloseTrigger>
                  </HStack>
                  {description ? (
                    <DrawerDescription {...overlayDescriptionStyle}>
                      {description}
                    </DrawerDescription>
                  ) : null}
                </Stack>
              </Stack>
            </DrawerHeader>
            <DrawerBody
              {...gutters}
              pt="form.headerToBody"
              pb={
                primaryActionLabel || endsInBar
                  ? 0
                  : aboveHomeBar('{spacing.6}')
              }
              flex={1}
              minH={0}
              overflowY="auto"
              display="flex"
              flexDirection="column"
              overscrollBehavior="contain"
              // A pinned DrawerBar covers the foot of the scroll: a control that
              // takes keyboard focus stops above it, not behind it (WCAG 2.4.11).
              // Not while focus is in the bar: its buttons sit in that padding,
              // and focusing one (a press on Save) would scroll the body to its
              // end.
              css={{
                [`&:has([${DRAWER_BAR_ATTR}]):not(:has([${DRAWER_BAR_ATTR}]:focus-within))`]:
                  { scrollPaddingBottom: FOCUS_ABOVE_BAR },
              }}
            >
              {/* As wide as the header, so the body lines up with the title
                even when a call site widens the panel. */}
              <Box
                w="full"
                flex={1}
                display="flex"
                flexDirection="column"
                minH={0}
              >
                {children}
                {primaryActionLabel ? (
                  // The box above shrinks to the body (`minH={0}`), so a child
                  // taller than the body overflows it, and the body's own bottom
                  // padding would end before the last row. This spacer is part
                  // of that flow: the last row is `formSpace.bodyToAction` above
                  // the button, scrolled to the end or not.
                  <Box aria-hidden flexShrink={0} pb="form.bodyToAction" />
                ) : null}
              </Box>
            </DrawerBody>
            {primaryActionLabel ? (
              <DrawerFooter
                {...gutters}
                pt={0}
                pb={aboveHomeBar('{spacing.4}')}
                flexShrink={0}
              >
                <HStack gap="form.inlineGap" w="full">
                  {secondaryActionLabel ? (
                    <Button
                      variant="secondary"
                      size="form"
                      onClick={() => {
                        onSecondaryAction?.()
                        onOpenChange(false)
                      }}
                    >
                      {secondaryActionLabel}
                    </Button>
                  ) : null}
                  <Button
                    variant="primary"
                    flex={1}
                    minW={0}
                    size="form"
                    onClick={() => {
                      onPrimaryAction?.()
                      onOpenChange(false)
                    }}
                  >
                    {primaryActionLabel}
                  </Button>
                </HStack>
              </DrawerFooter>
            ) : null}
          </Box>
        </DrawerContent>
      </DrawerPositioner>
    </>
  )

  return (
    <DrawerNestingContext.Provider value={true}>
      <DrawerCloseContext.Provider value={() => onOpenChange(false)}>
        <DrawerRoot
          open={present}
          onOpenChange={(d: { open: boolean }) => onOpenChange(d.open)}
          placement={placement}
          size={size}
          finalFocusEl={finalFocusEl}
          lazyMount
          unmountOnExit
        >
          {isBrowser
            ? createPortal(overlay, container?.current ?? document.body)
            : overlay}
        </DrawerRoot>
      </DrawerCloseContext.Provider>
    </DrawerNestingContext.Provider>
  )
}
