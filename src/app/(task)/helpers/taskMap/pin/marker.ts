import type { TaskMapCopy } from '../taskMapCopy'
import type { TaskMapTask } from '../types'
import {
  HOVER_CLOSE_DELAY_MS,
  HOVER_OPEN_DELAY_MS,
  PIN_ANIM_MS,
  PIN_EASE,
  pinMotionEnabled,
} from './animation'
import {
  pinAriaLabel,
  pinAvatarInitials,
  pinMilesText,
  pinPriceText,
} from './content'
import {
  type PinDom,
  type PinVisualState,
  applyPinVisualState,
  mountPersonAvatarStyles,
  mountPinStaticStyles,
} from './styles'

export type TaskMapPinHandle = {
  el: HTMLDivElement
  setSelected: (v: boolean) => void
  setExpanded: (v: boolean) => void
}

/**
 * Mapbox placement for a browse pin: tip sits on the true lat/lng.
 * Do not add a pixel lift here — that was the zone-era offset bug.
 */
export const PIN_MAPBOX_ANCHOR = 'bottom' as const
export const PIN_MAPBOX_OFFSET: [number, number] = [0, 0]

/**
 * Selected = visible tip + expanded label. Compact (pill) only when idle.
 * Never hide the dot for a zone circle.
 */
export function pinVisualState(
  isSelected: boolean,
  expanded: boolean,
): PinVisualState {
  const isExpanded = expanded || isSelected
  return {
    selected: isSelected,
    expanded: isExpanded,
    showPill: !isExpanded,
  }
}

/** Avatar chip inside a `person` pin pill: photo when available, else initials. */
function createPersonAvatarElement(task: TaskMapTask): HTMLSpanElement {
  const avatar = document.createElement('span')
  avatar.setAttribute('aria-hidden', 'true')
  const avatarUrl = task.avatarUrl?.trim()
  let img: HTMLImageElement | null = null
  if (avatarUrl) {
    img = document.createElement('img')
    img.src = avatarUrl
    img.alt = ''
    // A broken avatar URL falls back to initials, matching the no-URL branch.
    img.addEventListener('error', () => {
      img?.remove()
      avatar.textContent = pinAvatarInitials(task)
    })
    avatar.appendChild(img)
  } else {
    avatar.textContent = pinAvatarInitials(task)
  }
  mountPersonAvatarStyles(avatar, img)
  return avatar
}

function createPinDom(task: TaskMapTask): PinDom {
  const root = document.createElement('div')
  const popupShell = document.createElement('div')
  const popupReveal = document.createElement('div')
  const popupBody = document.createElement('div')
  const pricePillWrap = document.createElement('div')
  const pricePill = document.createElement('div')
  const pinDot = document.createElement('span')

  pinDot.setAttribute('aria-hidden', 'true')

  const isPerson = task.pinKind === 'person'
  if (isPerson) {
    const pillLabel = document.createElement('span')
    pillLabel.textContent = pinPriceText(task)
    pricePill.append(createPersonAvatarElement(task), pillLabel)
  } else {
    pricePill.textContent = pinPriceText(task)
  }

  const priceEl = document.createElement('div')
  priceEl.textContent = pinPriceText(task)
  const milesText = pinMilesText(task)
  let milesEl: HTMLDivElement | null = null
  if (milesText) {
    milesEl = document.createElement('div')
    milesEl.textContent = milesText
    popupBody.append(priceEl, milesEl)
  } else {
    popupBody.append(priceEl)
  }
  popupReveal.appendChild(popupBody)
  popupShell.appendChild(popupReveal)
  pricePillWrap.appendChild(pricePill)
  root.append(popupShell, pricePillWrap, pinDot)

  return {
    root,
    popupShell,
    popupReveal,
    popupBody,
    pricePillWrap,
    pricePill,
    priceEl,
    milesEl,
    pinDot,
    isPersonPin: isPerson,
  }
}

function pulsePinDot(pinDot: HTMLSpanElement, motion: boolean) {
  if (!motion || typeof pinDot.animate !== 'function') return
  pinDot.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.18)' },
      { transform: 'scale(1)' },
    ],
    { duration: PIN_ANIM_MS + 80, easing: PIN_EASE },
  )
}

function createHoverPeek(
  getSelected: () => boolean,
  getExpanded: () => boolean,
  setExpanded: (v: boolean) => void,
  onChange: () => void,
) {
  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined

  const clearTimers = () => {
    if (openTimer) clearTimeout(openTimer)
    if (closeTimer) clearTimeout(closeTimer)
    openTimer = undefined
    closeTimer = undefined
  }

  const onEnter = () => {
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = undefined
    }
    if (getSelected() || getExpanded()) return

    openTimer = setTimeout(() => {
      openTimer = undefined
      if (getSelected()) return
      setExpanded(true)
      onChange()
    }, HOVER_OPEN_DELAY_MS)
  }

  const onLeave = () => {
    if (openTimer) {
      clearTimeout(openTimer)
      openTimer = undefined
    }
    if (getSelected()) return

    closeTimer = setTimeout(() => {
      closeTimer = undefined
      setExpanded(false)
      onChange()
    }, HOVER_CLOSE_DELAY_MS)
  }

  return { onEnter, onLeave, clearTimers }
}

/**
 * The pill, the dot and the popup (`popupReveal`: the hover preview and the
 * selected card) all report the same tap. The page decides whether it selects
 * the task or opens it (FE-401), so no part of the pin opens a task on its own.
 */
function wireSelection(dom: PinDom, onSelect: () => void) {
  const stopAndSelect = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
    onSelect()
  }

  const onKeySelect = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onSelect()
  }

  // The aria-label follows the selection, so `render` sets it.
  dom.pricePill.setAttribute('role', 'button')
  dom.pricePill.tabIndex = 0
  dom.pricePill.addEventListener('click', stopAndSelect)
  dom.pricePill.addEventListener('keydown', onKeySelect)
  dom.pinDot.addEventListener('click', stopAndSelect)
  dom.popupReveal.addEventListener('click', stopAndSelect)
}

export function taskMarkerElement(
  task: TaskMapTask,
  selected: boolean,
  onSelect: () => void,
  copy: Pick<TaskMapCopy, 'pinOpensTask'>,
): TaskMapPinHandle {
  const motion = pinMotionEnabled()
  const dom = createPinDom(task)

  let isSelected = selected
  let expanded = false
  let wasExpanded = false

  mountPinStaticStyles(dom, motion)
  wireSelection(dom, onSelect)

  const render = () => {
    const state = pinVisualState(isSelected, expanded)
    const opening = state.expanded && !wasExpanded

    applyPinVisualState(dom, state, motion)
    dom.pricePill.setAttribute(
      'aria-label',
      pinAriaLabel(task, copy, isSelected),
    )
    if (opening) pulsePinDot(dom.pinDot, motion)
    wasExpanded = state.expanded
  }

  const hover = createHoverPeek(
    () => isSelected,
    () => expanded,
    (v) => {
      expanded = v
    },
    render,
  )

  dom.root.addEventListener('mouseenter', hover.onEnter)
  dom.root.addEventListener('mouseleave', hover.onLeave)

  render()

  return {
    el: dom.root,
    setSelected: (v) => {
      isSelected = v
      if (v) hover.clearTimers()
      render()
    },
    setExpanded: (v) => {
      expanded = v
      if (v) hover.clearTimers()
      render()
    },
  }
}
