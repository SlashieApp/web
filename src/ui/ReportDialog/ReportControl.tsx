'use client'

import type { IconButtonProps as ChakraIconButtonProps } from '@chakra-ui/react'
import { useState } from 'react'
import { LuEllipsisVertical, LuFlag } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'

import { Button } from '../Button/Button'
import { Dropdown, useDropdownClose } from '../Dropdown/Dropdown'
import { IconButton } from '../IconButton/IconButton'
import { useDialogError } from '../Modal/useDialogError'
import { ReportDialog } from './ReportDialog'
import bag from './i11n.json'
import type { ReportFormValues, ReportTargetKind } from './reportFormSchema'
import { reportKindPhrases } from './reportKindCopy'

export type ReportControlVariant = 'button' | 'menu' | 'icon' | 'overflow'

export type ReportControlProps = {
  kind: ReportTargetKind
  targetId: string
  targetTitle?: string
  targetMeta?: string
  targetImageSrc?: string
  variant?: ReportControlVariant
  /**
   * The `overflow` variant's ⋯ button: its size and look, for a page that
   * places it as its own icon button (the page header's option button).
   */
  overflowTriggerProps?: Omit<ChakraIconButtonProps, 'aria-label'>
  /** Called after the trigger opens the dialog (e.g. close a parent menu). */
  onOpened?: () => void
  /** Return false to block opening (e.g. redirect to login). */
  onRequestOpen?: () => boolean
  onSubmit: (values: ReportFormValues) => Promise<boolean>
  submitting?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function ReportTrigger({
  kind,
  variant,
  onOpen,
}: {
  kind: ReportTargetKind
  variant: Exclude<ReportControlVariant, 'overflow'>
  onOpen: () => void
}) {
  const t = useI11n(bag)
  const phrases = reportKindPhrases(kind, t)
  const label = phrases.label
  const aria = phrases.aria

  if (variant === 'icon') {
    return (
      <IconButton
        type="button"
        aria-label={aria}
        variant="ghost"
        onClick={onOpen}
      >
        <LuFlag size={18} />
      </IconButton>
    )
  }

  if (variant === 'menu') {
    return (
      <Button
        type="button"
        variant="ghost"
        justifyContent="flex-start"
        w="full"
        onClick={onOpen}
      >
        <LuFlag />
        {label}
      </Button>
    )
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={onOpen}>
      <LuFlag />
      {label}
    </Button>
  )
}

/** The overflow menu's row. The menu closes, as every menu does from a row. */
function ReportMenuRow({
  kind,
  onOpen,
}: {
  kind: ReportTargetKind
  onOpen: () => void
}) {
  const closeMenu = useDropdownClose()
  return (
    <ReportTrigger
      kind={kind}
      variant="menu"
      onOpen={() => {
        closeMenu()
        onOpen()
      }}
    />
  )
}

/**
 * Presentational report entry. The connected adapter supplies `onSubmit`
 * (GraphQL `createReport`) and auth gating via `onRequestOpen`.
 */
export function ReportControl({
  kind,
  variant = 'button',
  overflowTriggerProps,
  targetTitle,
  targetMeta,
  targetImageSrc,
  onOpened,
  onRequestOpen,
  onSubmit,
  submitting,
  open: openProp,
  onOpenChange,
}: ReportControlProps) {
  const t = useI11n(bag)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const isControlled = openProp !== undefined
  const open = isControlled ? openProp : uncontrolledOpen
  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }
  const failure = useDialogError(open)

  const openDialog = () => {
    if (onRequestOpen && !onRequestOpen()) return
    onOpened?.()
    setOpen(true)
  }

  const dialog = (
    <ReportDialog
      open={open}
      onOpenChange={setOpen}
      kind={kind}
      targetTitle={targetTitle}
      targetMeta={targetMeta}
      targetImageSrc={targetImageSrc}
      onSubmit={(values) => failure.run(() => onSubmit(values))}
      submitting={submitting}
      submitError={failure.error}
    />
  )

  if (variant === 'overflow') {
    return (
      <>
        <Dropdown
          contentLabel={t.moreActionsAria}
          mobilePlacement="bottom"
          align="end"
          width="max-content"
          trigger={
            <IconButton
              type="button"
              aria-label={t.moreActionsAria}
              variant="ghost"
              {...overflowTriggerProps}
            >
              <LuEllipsisVertical />
            </IconButton>
          }
        >
          <ReportMenuRow kind={kind} onOpen={openDialog} />
        </Dropdown>
        {dialog}
      </>
    )
  }

  return (
    <>
      <ReportTrigger kind={kind} variant={variant} onOpen={openDialog} />
      {dialog}
    </>
  )
}
