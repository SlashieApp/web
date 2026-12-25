'use client'

import {
  DialogBackdrop,
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
  HStack,
  Stack,
  chakra,
} from '@chakra-ui/react'
import type { FormEvent, ReactNode } from 'react'
import { useCallback, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuX } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { SHEET_MQ } from '@/theme/breakpoints'
import {
  aboveHomeBar,
  clearOfNotch,
  keyboardFrame,
  keyboardInset,
  safeArea,
} from '@/theme/safeArea'
import {
  APP_OVERLAY_Z_INDEX,
  overlayDescriptionStyle,
  sdlDialogFromFoot,
  sdlDialogMotion,
  sdlMotion,
  sdlScrimMotion,
} from '@/theme/styles'
import { useIsBrowser } from '@/utils/useIsBrowser'

import { Button } from '../Button'
import type { UiButtonProps } from '../Button/Button'
import { FormErrorText } from '../FormField/FormErrorText'
import { IconButton as UiIconButton } from '../IconButton/IconButton'
import { errorLineProps } from './errorLineProps'
import bag from './i11n.json'
import { useDescriptionPin } from './useDescriptionPin'

/**
 * SDL Modal. A centred dialog built on Chakra/Ark `Dialog`, so it keeps a focus
 * trap, ESC-to-close, scrim click-away, and `prefers-reduced-motion` awareness
 * for free. Visuals reference SDL semantic roles only. A dialog with fields
 * rises from the foot of a phone's screen instead (`sheetOnPhones`), and every
 * dialog ends above the on-screen keyboard, so its buttons stay in reach.
 *
 * SDL guarantees:
 * - Surface/border/text via roles (`bg.surface`, `border.default`, `text.*`).
 * - Close control is a >=44px `IconButton` that keeps its `aria-label` + focus ring.
 * - Footer buttons are `ModalButton`s (`Button` `size="form"`: 48 tall like the
 *   fields above them, green-ink primary, visible focus).
 * - Transitions use `sdlMotion`; the scrim/content animation honours reduced motion.
 *
 * Form spacing (FE-481, wiki Foundations-Form-Spacing): the header is the title,
 * then the optional `description` `formSpace.titleToSubtitle` (8) under it, and
 * the first field sits `formSpace.headerToBody` (24) below the header block.
 * The body ends so the last field is `formSpace.bodyToAction` (20) above the
 * buttons. The footer bar has no dividing line at rest and the header has none either:
 * a rule inside those 24 would crowd them. While the body scrolls under the bar
 * (a tall form in a short window), a hairline shows on the bar's top edge, and
 * goes at the end of the scroll. The header and the bar stay put
 * (`scrollBehavior="inside"`): a tall body scrolls between them, so the buttons
 * are always reachable. Only when the window has no room for the title block,
 * the bar and a body of any use (`dialogScrollsWhole`: a bar that wraps to two
 * rows, a very large text size, a window under about 250 tall) does the whole
 * dialog scroll instead, as it did before the bar was
 * pinned: nothing is ever pushed out of the frame. That is measured from the
 * laid out heights, not a fixed window height, so a phone on its side or a
 * short window that has the room keeps the title and the bar fixed.
 *
 * The description is pinned under the title while the dialog has room for the
 * header with it, the bar and a body of any use (`descriptionPin`: the 24, one
 * 48 field and the 20 above the bar). Past that (a long description in a short
 * window: a phone on its side, a large text size) it is the first block of the
 * scrolling body instead, 8 under the title where it was and 24 above the first
 * field or the bar, so no line of it is cut off, the main button is never
 * pushed out of the panel, and the title and the bar stay put. The app's
 * `Dialog` makes the same choice from the same numbers.
 *
 * The close button is in the title row, as in `Drawer`, so the two frames share
 * one header: the title 28 under the panel's top, the 20px glyph 12 inside the
 * 44px target, which reaches into the panel's padding.
 *
 * `size` keeps its legacy `sm | md | lg` names; `description` is new and
 * optional. With `onSubmit`, the body and footer are a form, so Enter in a
 * field submits.
 */

const modalPaddingX = { base: 5, md: 6 } as const

/** On a phone a form's dialog is a sheet: the screen's width, on its foot. */
const sheetPositionerCss = {
  [`@media ${SHEET_MQ}`]: { paddingInline: 0, paddingBottom: 0 },
}

/**
 * The sheet itself. Its sides are a drawer's (16), which is also what lets two
 * buttons share a row at 320. `last` is the part that ends it, above the home
 * bar.
 */
const sheetPanelCss = (last: 'body' | 'footer') => ({
  [`@media ${SHEET_MQ}`]: {
    ...sdlDialogFromFoot,
    maxWidth: 'none',
    marginBottom: 0,
    borderBottomRadius: 0,
    // The panel's own edge: only the top one is on the screen.
    borderWidth: '1px 0 0',
    '& .chakra-dialog__header, & .chakra-dialog__body, & .chakra-dialog__footer':
      { paddingInline: '{spacing.4}' },
    [`& .chakra-dialog__${last}`]: {
      paddingBottom: aboveHomeBar(
        last === 'footer' ? '{spacing.4}' : '{spacing.6}',
      ),
    },
  },
})

/**
 * What is wrong with a field (`showFieldMessage`) comes in right down to the
 * bar, not clear of it as a field does: in a short window that leaves more of
 * the field itself in view above it.
 */
const wordsAtTheBarCss = {
  '& [role=alert]': {
    scrollMarginBottom: 'calc(-1 * {spacing.form.bodyToAction})',
  },
}

export type ModalSize = 'sm' | 'md' | 'lg'

/** The hairline on the bar while the body has more under it: the frame's own edge colour, drawn above the bar so no layout moves. */
const BAR_SCROLL_EDGE = '0 -1px 0 0 {colors.border.default}'

/**
 * Whether the element has content below its visible part: a ref callback for
 * the scrolling body, and the answer. It looks again when the body scrolls and
 * when the body or its content changes size (an error appears, the window
 * resizes), so the cue is there exactly while there is more to reach.
 */
function useHasMoreBelow() {
  const [moreBelow, setMoreBelow] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const ref = useCallback((node: HTMLElement | null) => {
    stop.current?.()
    stop.current = null
    if (!node) {
      setMoreBelow(false)
      return
    }
    const look = () =>
      setMoreBelow(node.scrollHeight - node.scrollTop - node.clientHeight > 1)
    look()
    node.addEventListener('scroll', look, { passive: true })
    const observer = new ResizeObserver(look)
    observer.observe(node)
    for (const child of node.children) observer.observe(child)
    stop.current = () => {
      node.removeEventListener('scroll', look)
      observer.disconnect()
    }
  }, [])
  return [ref, moreBelow] as const
}

const sizeMaxW: Record<ModalSize, string> = {
  sm: '400px',
  md: '480px',
  lg: '560px',
}

/**
 * A button of a dialog's bar: 48 tall, like the fields above it (the spec's
 * `controlHeight`). Its side padding stays 16, the dialog button's own, so a
 * pair of labels fits the same width as before the height changed.
 */
export function ModalButton(props: UiButtonProps) {
  return <Button size="form" px={4} {...props} />
}

/**
 * The buttons of a dialog's bar, right-aligned: `formSpace.inlineGap` (12)
 * apart on a line. When they do not fit one line (a phone 320 to 344 wide) they
 * wrap onto their own lines, the main button on top, 8 apart
 * (`alternativesGap`), instead of leaving the left one outside the dialog.
 */
export function ModalActions({ children }: { children: ReactNode }) {
  return (
    <HStack
      columnGap="form.inlineGap"
      rowGap="form.alternativesGap"
      w="full"
      justify="flex-end"
      flexWrap="wrap-reverse"
    >
      {children}
    </HStack>
  )
}

export type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /**
   * Muted line under the title (8 below it): the intro, not body copy. It is the
   * dialog's accessible description, so a confirm's one sentence goes here.
   */
  description?: ReactNode
  /**
   * The id (or ids, space separated) of body content that is read with the
   * description: a list the description's lead-in introduces ("Here is what
   * happens:"), so a screen reader hears the whole of it when the dialog opens,
   * before focus lands on a field. The dialog is described by the description,
   * then these. Give the element an `id`; the layout does not change.
   */
  describedBy?: string
  /**
   * The body. A confirm that is only a sentence passes it as `description` and
   * leaves this out (or `null`): the buttons then sit `headerToBody` (24)
   * under the description, as the first block after the header.
   */
  children?: ReactNode
  size?: ModalSize
  /**
   * For a dialog with fields to fill in: on a phone it rises from the foot of
   * the screen, full width, next to the thumb and the keyboard. A short confirm
   * leaves this out and stays in the middle.
   */
  sheetOnPhones?: boolean
  /** Secondary footer action (left). Defaults to "Cancel", in the page's language. */
  cancelLabel?: string
  onCancel?: () => void
  /** Primary footer action (right). */
  submitLabel?: string
  /** `danger` is the red button, for an action that cancels or removes. */
  submitVariant?: 'primary' | 'danger'
  /** Gets the dialog's form, for `focusFirstInvalid` after a failed check. */
  onSubmit?: (form: HTMLFormElement) => void
  submitLoading?: boolean
  submitDisabled?: boolean
  /** When set, shows a back-style secondary action instead of cancel. */
  backLabel?: string
  onBack?: () => void
  /** Hide default footer (use for custom footers in children). */
  hideFooter?: boolean
  footer?: ReactNode
  /**
   * Why the action failed: a line of its own above the footer's buttons (also
   * a custom `footer`), read out as it appears. `useDialogError` holds it.
   */
  error?: ReactNode
  /**
   * Where the focus goes as it closes, for a dialog with no control to go back
   * to. Left out, it goes back to the one that opened it.
   */
  finalFocusEl?: () => HTMLElement | null
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  describedBy,
  children,
  size = 'md',
  sheetOnPhones = false,
  cancelLabel,
  onCancel,
  submitLabel,
  submitVariant = 'primary',
  onSubmit,
  submitLoading = false,
  submitDisabled = false,
  backLabel,
  onBack,
  hideFooter = false,
  footer,
  error,
  finalFocusEl,
}: ModalProps) {
  const t = useI11n(bag)
  const showFooter = !hideFooter && (footer != null || submitLabel != null)
  const hasBody = children != null && children !== false
  const {
    descriptionInBody,
    scrollsWhole,
    positionerRef,
    headerRef,
    footerRef,
    descriptionRef,
  } = useDescriptionPin({
    hasDescription: Boolean(description),
    hasBody,
    showFooter,
  })
  const [bodyRef, moreBelow] = useHasMoreBelow()
  const isBrowser = useIsBrowser()
  // The description's own id, so the dialog's `aria-describedby` can list it
  // first and the body content after it.
  const descriptionId = useId()
  const describedByIds = describedBy
    ? [description ? descriptionId : null, describedBy]
        .filter(Boolean)
        .join(' ')
    : undefined

  const handleClose = () => onOpenChange(false)

  const handleCancel = () => {
    if (onCancel) onCancel()
    else handleClose()
  }

  const handleBack = () => {
    if (onBack) onBack()
    else handleCancel()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!submitDisabled && !submitLoading) onSubmit?.(event.currentTarget)
  }

  // One description, drawn under the title or, when the dialog has no room for
  // it there, as the first block of the body (`useDescriptionPin`). In the body
  // the 24 to the next block (the first field, or the bar when there is no
  // body) is its own, and the body's top padding is the 8 under the title.
  const descriptionNode = description ? (
    <DialogDescription
      ref={descriptionRef}
      {...overlayDescriptionStyle}
      mb={descriptionInBody ? 'form.headerToBody' : undefined}
    >
      {description}
    </DialogDescription>
  ) : null

  const bodyAndFooter = (
    <>
      <DialogBody
        ref={bodyRef}
        px={modalPaddingX}
        pt={descriptionInBody ? 'form.titleToSubtitle' : 'form.headerToBody'}
        pb={showFooter ? (hasBody ? 'form.bodyToAction' : 0) : 6}
        // A field that takes focus stops clear of the title and the bar.
        scrollPaddingBlock="form.bodyToAction"
        // Not the scroller when the whole dialog is: squeezed between the bars
        // the body would have no height left.
        flex={scrollsWhole ? '0 0 auto' : undefined}
        overflow={scrollsWhole ? 'visible' : undefined}
        css={scrollsWhole ? undefined : wordsAtTheBarCss}
      >
        {/* Direct children are one field apart (20), like a FormStack's: a
            second block next to a form does not drift to the old 24. With no
            body (a confirm whose sentence is the description) the padding
            above is the whole step from the header to the bar. */}
        {descriptionInBody ? descriptionNode : null}
        {hasBody ? (
          <Stack
            gap="form.fieldGap"
            fontSize="md"
            color="text.muted"
            lineHeight="1.625"
          >
            {children}
          </Stack>
        ) : null}
      </DialogBody>

      {showFooter ? (
        <DialogFooter
          ref={footerRef}
          px={modalPaddingX}
          pt={0}
          pb={4}
          flexShrink={0}
          gap={3}
          justifyContent="flex-end"
          {...errorLineProps(error)}
          // No line at rest. While the body scrolls under the bar a hairline
          // marks its edge, so a block cut off by it reads as "more below".
          boxShadow={moreBelow ? BAR_SCROLL_EDGE : 'none'}
          transitionProperty="box-shadow"
          transitionDuration={sdlMotion.duration.moderate}
          transitionTimingFunction={sdlMotion.easing.standard}
        >
          {error ? <FormErrorText w="full">{error}</FormErrorText> : null}
          {footer ?? (
            <ModalActions>
              {backLabel ? (
                <ModalButton
                  type="button"
                  variant="secondary"
                  onClick={handleBack}
                >
                  {backLabel}
                </ModalButton>
              ) : (
                <ModalButton
                  type="button"
                  variant="secondary"
                  onClick={handleCancel}
                >
                  {cancelLabel ?? t.cancel}
                </ModalButton>
              )}
              {submitLabel ? (
                <ModalButton
                  type={onSubmit ? 'submit' : 'button'}
                  variant={submitVariant}
                  loading={submitLoading}
                  disabled={submitDisabled}
                  minW="120px"
                >
                  {submitLabel}
                </ModalButton>
              ) : null}
            </ModalActions>
          )}
        </DialogFooter>
      ) : null}
    </>
  )

  const overlay = (
    <>
      {/* Scrim: dim + blur the canvas behind the dialog, using the SDL
          `bg.overlay` ink wash (not pure black). Fixed + high z-index so
          Header / map / dock dim even if a parent has overflow/transform. */}
      <DialogBackdrop
        bg="bg.overlay"
        backdropFilter="blur(4px)"
        position="fixed"
        inset="0"
        zIndex={APP_OVERLAY_Z_INDEX}
        css={sdlScrimMotion}
      />
      <DialogPositioner
        ref={positionerRef}
        {...keyboardFrame}
        px={clearOfNotch('{spacing.4}')}
        pt={`max({spacing.4}, ${safeArea.top})`}
        pb={`max({spacing.4}, ${safeArea.bottom} - ${keyboardInset})`}
        position="fixed"
        inset="0"
        zIndex={APP_OVERLAY_Z_INDEX}
        css={sheetOnPhones ? sheetPositionerCss : undefined}
      >
        <DialogContent
          {...(describedByIds ? { 'aria-describedby': describedByIds } : {})}
          bg="bg.surface"
          borderRadius="lg"
          boxShadow="e5"
          borderWidth="1px"
          borderColor="border.default"
          maxW={sizeMaxW[size]}
          maxH="full"
          w="full"
          mx="auto"
          overflowX="hidden"
          overflowY={scrollsWhole ? 'auto' : 'hidden'}
          transitionProperty="opacity, transform"
          transitionDuration={sdlMotion.duration.moderate}
          transitionTimingFunction={sdlMotion.easing.standard}
          // The panel arrives on `push` and leaves quickly (FE-620). Reduced
          // motion: it fades, and nothing grows or shrinks.
          css={[
            sdlDialogMotion,
            sheetOnPhones ? sheetPanelCss(showFooter ? 'footer' : 'body') : {},
          ]}
        >
          <DialogHeader ref={headerRef} px={modalPaddingX} pt={5} pb={0}>
            {/* As in `Drawer`: the 44px close button is taller than the title,
                so its margins (-8) take it out of the row's height, and the
                row's top padding (8) keeps the title where a 44px row had it.
                The description is 8 under the title text, not under a row
                with slack. */}
            <Stack gap="form.titleToSubtitle" w="full">
              <HStack align="center" justify="space-between" gap={3} pt={2}>
                <DialogTitle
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
                </DialogTitle>
                {/* Unstyled: Chakra floats the close button in the panel's
                    corner, above the title. Here it is in the row, so the two
                    centre on each other. */}
                <DialogCloseTrigger asChild unstyled>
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
                </DialogCloseTrigger>
              </HStack>
              {descriptionInBody ? null : descriptionNode}
            </Stack>
          </DialogHeader>

          {onSubmit ? (
            <chakra.form display="contents" noValidate onSubmit={handleSubmit}>
              {bodyAndFooter}
            </chakra.form>
          ) : (
            bodyAndFooter
          )}
        </DialogContent>
      </DialogPositioner>
    </>
  )

  return (
    <DialogRoot
      open={open}
      ids={describedBy ? { description: descriptionId } : undefined}
      onOpenChange={(details: { open: boolean }) => onOpenChange(details.open)}
      finalFocusEl={finalFocusEl}
      placement="center"
      motionPreset="none"
      scrollBehavior="inside"
    >
      {isBrowser ? createPortal(overlay, document.body) : overlay}
    </DialogRoot>
  )
}
