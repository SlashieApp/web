'use client'

import {
  Box,
  type BoxProps,
  chakra,
  useBreakpointValue,
} from '@chakra-ui/react'
import {
  type FocusEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import { sdlFocusRing, sdlMotion } from '@/theme/styles'

import {
  Drawer,
  type DrawerPlacement,
  useCloseFromItem,
  useInsideDrawer,
} from '../Drawer'

/**
 * SDL popover surface. Reduced-motion safe: animates transform/opacity only and
 * the `@media (prefers-reduced-motion: reduce)` clause disables the enter motion.
 */
const sdlPanelMotion = {
  transformOrigin: 'top',
  animation: `sdl-dropdown-in ${sdlMotion.duration.moderate} ${sdlMotion.easing.decelerate}`,
  '@keyframes sdl-dropdown-in': {
    from: { opacity: 0, transform: 'translateY(-4px) scale(0.98)' },
    to: { opacity: 1, transform: 'translateY(0) scale(1)' },
  },
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
} as const

/** How long the panel stays mounted while the exit transition plays. */
const PANEL_EXIT_MS = 160

/**
 * How long a dialog takes to leave (`sdlDialogMotion`). A panel that holds one
 * stays on the page this long after it closes, so the exit can play.
 */
const DIALOG_EXIT_MS = Number.parseFloat(sdlMotion.duration.moderate)

/**
 * Padding of the menu panel (Chakra step 2 = 8px), the same on every side and in
 * both modes: the rows are inset 8 from the panel's edge (Foundations-Form-Spacing,
 * menus). Rows stay rows: they keep their own height and padding and sit flush
 * against each other, so this is the whole panel frame. Below `lg` the panel is
 * the Drawer, whose own gutter and header gap (24) frame the rows.
 */
const PANEL_PADDING = 2

/**
 * The tallest a popover panel gets: the viewport less the sticky header it
 * hangs from (the panel starts 76 down, 8 under the trigger) and 12 of air. A
 * taller one scrolls inside.
 */
const PANEL_MAX_H = 'calc({sizes.screen} - 88px)'

/**
 * Exit motion — mirrors the enter keyframes as a transition back to hidden.
 * `alignTransform` preserves alignment transforms (e.g. centered panels).
 */
function sdlPanelExit(alignTransform = '') {
  return {
    opacity: 0,
    transform: `${alignTransform} translateY(-4px) scale(0.98)`.trim(),
    pointerEvents: 'none',
    transitionProperty: 'opacity, transform',
    transitionDuration: sdlMotion.duration.base,
    transitionTimingFunction: sdlMotion.easing.accelerate,
    '@media (prefers-reduced-motion: reduce)': {
      transition: 'none',
    },
  } as const
}

type DropdownPhase = 'closed' | 'open' | 'closing'

/**
 * Open/close with an animated exit: closing keeps the panel mounted for
 * `PANEL_EXIT_MS` so the fade/slide-out transition can play before unmount.
 */
function useDropdownPhase(
  defaultOpen: boolean,
  onOpenChange?: (open: boolean) => void,
) {
  const [phase, setPhase] = useState<DropdownPhase>(
    defaultOpen ? 'open' : 'closed',
  )
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const setOpenState = useCallback(
    (next: boolean) => {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current)
        exitTimerRef.current = null
      }
      if (next) {
        setPhase('open')
      } else {
        setPhase((prev) => (prev === 'closed' ? 'closed' : 'closing'))
        exitTimerRef.current = setTimeout(() => {
          setPhase('closed')
          exitTimerRef.current = null
        }, PANEL_EXIT_MS)
      }
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  return {
    open: phase === 'open',
    rendered: phase !== 'closed',
    closing: phase === 'closing',
    setOpenState,
  }
}

const DropdownCloseContext = createContext<(() => void) | null>(null)

/** Default trigger shell (used when `trigger` is not a React element). */
const DropdownTriggerButton = chakra('button')

/** Close the nearest click-mode `Dropdown` panel. No-op outside a dropdown. */
export function useDropdownClose() {
  return useContext(DropdownCloseContext) ?? (() => {})
}

export type DropdownTriggerApi = {
  /** Whether the panel is currently open. */
  open: boolean
  /** Toggle the panel open/closed. */
  toggle: () => void
  /** Close the panel. */
  close: () => void
  /** Attach to the trigger element so focus returns here on Escape. */
  triggerRef: Ref<HTMLButtonElement>
  /** Spread onto the trigger for disclosure ARIA wiring. */
  triggerProps: {
    'aria-expanded': boolean
    'aria-controls': string
  }
}

/** Mobile drawer edge. Maps left/right/bottom onto `@ui` Drawer placement. */
export type DropdownMobilePlacement = 'start' | 'end' | 'bottom'

type DropdownBaseProps = {
  /** Horizontal alignment of the panel relative to the trigger. */
  align?: 'start' | 'end' | 'center'
  /** Start opened (Storybook / controlled-open scenarios). */
  defaultOpen?: boolean
  /** Controlled open state. */
  open?: boolean
  /** Notified whenever open state changes. */
  onOpenChange?: (open: boolean) => void
  /** Override / extend the default popover surface styling. */
  contentProps?: BoxProps
  /**
   * Below `lg` (phone + tablet), the menu opens as `@ui` Drawer instead of a
   * popover.
   * Ignored when this dropdown is already inside a Drawer (no nesting),
   * unless `allowNested` is set.
   */
  mobilePlacement?: DropdownMobilePlacement
  /**
   * Open as a new overlay even when already inside a Drawer. The parent
   * overlay should close itself so only the new panel stays on screen.
   */
  allowNested?: boolean
}

export type ClickDropdownProps = DropdownBaseProps & {
  /** Accessible label for the popover region. */
  contentLabel: string
  /** Panel width (click mode). */
  width?: BoxProps['w']
  hoverExpand?: false
  /**
   * Trigger element or render prop. Pass JSX (e.g. `IconButton`) and `Dropdown`
   * merges toggle + ARIA; use the render prop when you need full control.
   */
  trigger: ReactNode | ((api: DropdownTriggerApi) => ReactNode)
  /**
   * Panel contents as JSX or render prop. JSX slots can call `useDropdownClose()`.
   */
  children: ReactNode | ((api: { close: () => void }) => ReactNode)
}

export type HoverDropdownProps = DropdownBaseProps & {
  /** Open on pointer hover and keyboard focus instead of click. */
  hoverExpand: true
  /** Accessible label for the popover region. */
  contentLabel?: string
  /** Hover/focus target (e.g. nav link). ARIA props merge when this is a single React element. */
  trigger: ReactNode
  /** Dropdown panel body. */
  children: ReactNode
  /** Chakra spacing token: invisible gap between trigger and panel for easier pointer travel. */
  gutter?: BoxProps['pt']
  openDelayMs?: number
  closeDelayMs?: number
  /** Root wrapper props (position, display, etc.). */
  rootProps?: Omit<BoxProps, 'children'>
}

export type DropdownProps = ClickDropdownProps | HoverDropdownProps

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(node)
      else if (ref && typeof ref === 'object') {
        ;(ref as React.MutableRefObject<T | null>).current = node
      }
    }
  }
}

function mergeTriggerAria(
  trigger: ReactNode,
  open: boolean,
  controlsId: string,
): ReactNode {
  if (!isValidElement(trigger)) return trigger
  return cloneElement(trigger as ReactElement<Record<string, unknown>>, {
    'aria-expanded': open,
    'aria-controls': controlsId,
  })
}

function renderClickTrigger(
  trigger: ClickDropdownProps['trigger'],
  api: DropdownTriggerApi,
): ReactNode {
  if (typeof trigger === 'function') return trigger(api)
  if (!isValidElement(trigger)) {
    return (
      <DropdownTriggerButton
        ref={api.triggerRef}
        type="button"
        onClick={api.toggle}
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        minH="44px"
        minW="44px"
        borderRadius="md"
        color="text.default"
        cursor="pointer"
        transitionProperty="color, background-color, box-shadow"
        transitionDuration={sdlMotion.duration.moderate}
        transitionTimingFunction={sdlMotion.easing.standard}
        _hover={{ bg: 'bg.subtle' }}
        _focusVisible={sdlFocusRing}
        {...api.triggerProps}
      >
        {trigger}
      </DropdownTriggerButton>
    )
  }

  const element = trigger as ReactElement<{
    onClick?: (event: React.MouseEvent<HTMLElement>) => void
    ref?: Ref<HTMLButtonElement>
  }>

  return cloneElement(element, {
    ref: mergeRefs(api.triggerRef, element.props.ref),
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      element.props.onClick?.(event)
      if (!event.defaultPrevented) api.toggle()
    },
    ...api.triggerProps,
  })
}

function renderClickChildren(
  children: ClickDropdownProps['children'],
  close: () => void,
): ReactNode {
  if (typeof children === 'function') return children({ close })
  return (
    <DropdownCloseContext.Provider value={close}>
      {children}
    </DropdownCloseContext.Provider>
  )
}

function useMobileDrawerPresentation(allowNested = false) {
  const isMobile =
    useBreakpointValue({ base: true, lg: false }, { fallback: 'base' }) ?? false
  const insideDrawer = useInsideDrawer()
  return isMobile && (allowNested || !insideDrawer)
}

function DropdownMobileDrawer({
  open,
  onOpenChange,
  title,
  placement,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  placement: DropdownMobilePlacement
  children: ReactNode
}) {
  const drawerPlacement: DrawerPlacement = placement
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      placement={drawerPlacement}
      size={placement === 'bottom' ? 'xs' : 'sm'}
      contentProps={
        placement === 'bottom' ? { h: 'auto', maxH: '80%' } : undefined
      }
    >
      {children}
    </Drawer>
  )
}

function ClickDropdown({
  trigger,
  children,
  contentLabel,
  align = 'end',
  width = '300px',
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  contentProps,
  mobilePlacement = 'bottom',
  allowNested = false,
}: ClickDropdownProps) {
  const { open, rendered, closing, setOpenState } = useDropdownPhase(
    defaultOpen,
    onOpenChange,
  )

  if (controlledOpen === true && !open && !closing) {
    setOpenState(true)
  }
  if (controlledOpen === false && open) {
    setOpenState(false)
  }
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const useDrawer = useMobileDrawerPresentation(allowNested)
  const presentationRef = useRef(useDrawer)

  const close = useCallback(() => setOpenState(false), [setOpenState])
  const toggle = useCallback(() => setOpenState(!open), [open, setOpenState])
  // Only the phone drawer is a zag layer that would take an item's dialog
  // down with it, so it waits for the dialog to close first.
  const closeAfterDialogs = useCloseFromItem(close)
  // The popover closes straight away. A row may own the dialog it opens
  // (Report), so the panel stays on the page, hidden, until that has gone.
  const [holdsDialog, setHoldsDialog] = useState(false)
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const releaseAfterDialogs = useCloseFromItem(
    useCallback(() => {
      releaseTimerRef.current = setTimeout(
        () => setHoldsDialog(false),
        DIALOG_EXIT_MS,
      )
    }, []),
  )
  useEffect(() => () => clearTimeout(releaseTimerRef.current), [])
  const closePopoverFromItem = useCallback(() => {
    // Focus goes to the menu's button before the row's action runs, so a
    // dialog it opens has somewhere to return to: the row is about to go.
    if (panelRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus({ preventScroll: true })
    }
    clearTimeout(releaseTimerRef.current)
    setHoldsDialog(true)
    close()
    releaseAfterDialogs()
  }, [close, releaseAfterDialogs])
  const closeFromItem = useDrawer ? closeAfterDialogs : closePopoverFromItem

  useEffect(() => {
    if (presentationRef.current === useDrawer) return
    presentationRef.current = useDrawer
    setOpenState(false)
  }, [useDrawer, setOpenState])

  useEffect(() => {
    if (!open || useDrawer) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (panelRef.current?.contains(target)) return
      if (triggerRef.current?.contains(target)) return
      close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, close, useDrawer])

  useEffect(() => {
    if (!open || useDrawer) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, close, useDrawer])

  useEffect(() => {
    if (!open || useDrawer) return
    const firstFocusable = panelRef.current?.querySelector<HTMLElement>(
      'a, button:not([disabled])',
    )
    firstFocusable?.focus()
  }, [open, useDrawer])

  const alignTransform = align === 'center' ? 'translateX(-50%)' : ''
  const alignProps =
    align === 'start'
      ? { left: 0, right: undefined }
      : align === 'center'
        ? { left: '50%', right: undefined, transform: alignTransform }
        : { left: undefined, right: 0 }

  const triggerApi: DropdownTriggerApi = {
    open,
    toggle,
    close,
    triggerRef,
    // Disclosure pattern: the panel holds ordinary links and buttons, not
    // ARIA menu items with arrow-key handling, so no menu roles.
    triggerProps: {
      'aria-expanded': open,
      'aria-controls': panelId,
    },
  }

  const menu = renderClickChildren(children, closeFromItem)

  return (
    <Box position="relative" display="inline-block">
      {renderClickTrigger(trigger, triggerApi)}

      {useDrawer ? (
        <DropdownMobileDrawer
          open={open}
          onOpenChange={(next) => {
            setOpenState(next)
            if (!next) triggerRef.current?.focus()
          }}
          title={contentLabel}
          placement={mobilePlacement}
        >
          {menu}
        </DropdownMobileDrawer>
      ) : rendered || holdsDialog ? (
        <Box
          ref={panelRef}
          id={panelId}
          aria-hidden={closing}
          hidden={!rendered}
          position="absolute"
          top="calc(100% + 8px)"
          zIndex={50}
          w={width}
          bg="bg.surface"
          borderRadius="xl"
          boxShadow="e3"
          p={PANEL_PADDING}
          // A tall panel (the account menu is about 800 for a worker) stops
          // short of the viewport and scrolls, so its last rows can be reached
          // on a short window: the header it hangs from is sticky.
          maxH={PANEL_MAX_H}
          overflowX="hidden"
          overflowY="auto"
          overscrollBehavior="contain"
          css={closing ? sdlPanelExit(alignTransform) : sdlPanelMotion}
          {...alignProps}
          {...contentProps}
        >
          {menu}
        </Box>
      ) : null}
    </Box>
  )
}

function HoverDropdown({
  trigger,
  children,
  align = 'start',
  gutter = 2,
  openDelayMs = 0,
  closeDelayMs = 150,
  contentProps,
  contentLabel = 'Submenu',
  onOpenChange,
  defaultOpen = false,
  rootProps,
  mobilePlacement = 'bottom',
}: HoverDropdownProps) {
  const contentDomId = useId()
  const { open, rendered, closing, setOpenState } = useDropdownPhase(
    defaultOpen,
    onOpenChange,
  )
  const useDrawer = useMobileDrawerPresentation()
  const presentationRef = useRef(useDrawer)
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (presentationRef.current === useDrawer) return
    presentationRef.current = useDrawer
    setOpenState(false)
  }, [useDrawer, setOpenState])

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
  }, [])

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleOpen = useCallback(() => {
    clearCloseTimer()
    clearOpenTimer()
    if (openDelayMs <= 0) {
      setOpenState(true)
      return
    }
    openTimerRef.current = setTimeout(() => {
      setOpenState(true)
      openTimerRef.current = null
    }, openDelayMs)
  }, [clearCloseTimer, clearOpenTimer, openDelayMs, setOpenState])

  const scheduleClose = useCallback(() => {
    clearOpenTimer()
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      setOpenState(false)
      closeTimerRef.current = null
    }, closeDelayMs)
  }, [clearCloseTimer, clearOpenTimer, closeDelayMs, setOpenState])

  const onFocusCapture = useCallback(() => {
    clearCloseTimer()
    clearOpenTimer()
    setOpenState(true)
  }, [clearCloseTimer, clearOpenTimer, setOpenState])

  const onBlurCapture = useCallback(
    (e: FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget
      if (next instanceof Node && e.currentTarget.contains(next)) return
      scheduleClose()
    },
    [scheduleClose],
  )

  const alignProps: BoxProps =
    align === 'end'
      ? { right: 0, left: 'auto' }
      : align === 'center'
        ? { left: '50%', transform: 'translateX(-50%)' }
        : { left: 0, right: 'auto' }

  const {
    position = 'relative',
    display = 'inline-block',
    ...restRootProps
  } = rootProps ?? {}

  return (
    <Box
      position={position}
      display={display}
      onPointerEnter={scheduleOpen}
      onPointerLeave={scheduleClose}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      {...restRootProps}
    >
      {mergeTriggerAria(trigger, open, contentDomId)}
      {useDrawer ? (
        <DropdownMobileDrawer
          open={open}
          onOpenChange={setOpenState}
          title={contentLabel}
          placement={mobilePlacement}
        >
          {children}
        </DropdownMobileDrawer>
      ) : rendered ? (
        <Box
          position="absolute"
          top="100%"
          zIndex={50}
          pt={gutter}
          pointerEvents={closing ? 'none' : undefined}
          {...alignProps}
        >
          <Box
            as="section"
            id={contentDomId}
            aria-label={contentLabel}
            aria-hidden={closing}
            bg="bg.surface"
            borderRadius="xl"
            boxShadow="e3"
            p={PANEL_PADDING}
            minW="200px"
            css={closing ? sdlPanelExit() : sdlPanelMotion}
            {...contentProps}
          >
            {children}
          </Box>
        </Box>
      ) : null}
    </Box>
  )
}

/**
 * Universal dropdown popover. Default: click to open with click-outside + Escape.
 * Set `hoverExpand` for nav-style hover/focus menus. Below `lg` (phone + tablet) the panel is
 * `@ui` Drawer unless this menu is already inside a Drawer.
 */
export function Dropdown(props: DropdownProps) {
  if (props.hoverExpand) {
    return <HoverDropdown {...props} />
  }
  return <ClickDropdown {...props} />
}
