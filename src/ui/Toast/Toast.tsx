'use client'

import {
  Toast as ChakraToast,
  Spinner,
  Stack,
  type ToastRootProps,
} from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { LuX } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { sdlMotion, touchTargetCss } from '@/theme/styles'

import bag from './i11n.json'

/**
 * SDL Toast — presentational chrome for a single toast. Render it inside a
 * Chakra `Toaster` callback (the toaster machine keeps placement, stacking,
 * auto-dismiss timing, swipe and enter/exit animation); this component supplies
 * SDL surface + status styling.
 *
 * Status is never colour alone: `Toast.Indicator` renders a type icon (and the
 * title is the label), so meaning survives without colour. Green/solid fills are
 * not used for text, so no green-ink concern applies here.
 */
export type UiToastType = 'success' | 'error' | 'info' | 'warning' | 'loading'

type SdlStatusFamily = 'success' | 'danger' | 'info' | 'warning'

const familyByType: Record<UiToastType, SdlStatusFamily> = {
  success: 'success',
  error: 'danger',
  info: 'info',
  warning: 'warning',
  loading: 'info',
}

/**
 * Minimal shape of the Ark/Chakra toast object passed to the Toaster render fn.
 * `type` is widened to `string` so the raw toaster payload assigns cleanly; it is
 * narrowed back to a known {@link UiToastType} (default `info`) at render.
 */
export type UiToastData = {
  id?: string
  type?: string
  title?: ReactNode
  description?: ReactNode
  action?: { label: ReactNode }
  closable?: boolean
}

export type UiToastProps = ToastRootProps & {
  toast: UiToastData
}

/**
 * The height of one line of text, and of the leading icon's box (Chakra's
 * indicator and the `md` spinner are both 20px). So the icon sits on the first
 * line of the title (of the description when there is no title), however many
 * lines the toast wraps to, and the close button is centred on that line too.
 */
const FIRST_LINE = '20px'

/**
 * A pop-up behind another shows only its edge, no taller than that one: its
 * words come back when the stack opens.
 * Reduced motion: a pop-up fades where it is. A leaving one holds its place
 * until it has faded, then goes where the recipe sends it, unseen.
 */
const toastCss = {
  '&[data-sibling][data-overlap]': {
    overflow: 'hidden',
    '& > *': { opacity: 0 },
  },
  '@media (prefers-reduced-motion: reduce)': {
    transition: `opacity ${sdlMotion.duration.base} linear`,
    _closed: {
      transition: `opacity ${sdlMotion.duration.base} linear, translate 0s linear ${sdlMotion.duration.base}, scale 0s linear ${sdlMotion.duration.base}`,
    },
  },
}

function toToastType(value: string | undefined): UiToastType {
  return value && value in familyByType ? (value as UiToastType) : 'info'
}

export function Toast({ toast, ...rootProps }: UiToastProps) {
  const t = useI11n(bag)
  const type = toToastType(toast.type)
  const family = familyByType[type]

  return (
    <ChakraToast.Root
      width={{ md: 'sm' }}
      bg="bg.surface"
      color="text.default"
      borderRadius="lg"
      boxShadow="e3"
      gap="3"
      p="4"
      alignItems="flex-start"
      transitionDuration={sdlMotion.duration.moderate}
      transitionTimingFunction={sdlMotion.easing.standard}
      css={toastCss}
      {...rootProps}
    >
      {type === 'loading' ? (
        <Spinner
          size="md"
          color={`status.${family}.solid`}
          borderWidth="2px"
          flexShrink={0}
        />
      ) : (
        <ChakraToast.Indicator color={`status.${family}.solid`} />
      )}

      <Stack gap="1" flex="1" minWidth={0}>
        {toast.title ? (
          <ChakraToast.Title
            color="text.default"
            fontSize="sm"
            fontWeight={500}
            lineHeight={FIRST_LINE}
          >
            {toast.title}
          </ChakraToast.Title>
        ) : null}
        {toast.description ? (
          <ChakraToast.Description
            color="text.muted"
            fontSize="sm"
            lineHeight={FIRST_LINE}
          >
            {toast.description}
          </ChakraToast.Description>
        ) : null}
      </Stack>

      {toast.action ? (
        <ChakraToast.ActionTrigger
          color="text.link"
          fontWeight={500}
          fontSize="sm"
          position="relative"
          css={touchTargetCss}
        >
          {toast.action.label}
        </ChakraToast.ActionTrigger>
      ) : null}

      {toast.closable ? (
        <ChakraToast.CloseTrigger
          aria-label={t.dismiss}
          // In the row, so long text wraps before it (Chakra floats it over
          // the corner). Its 24px box is 4px taller than the first line, and
          // a finger gets 44 round it.
          position="relative"
          top="auto"
          insetEnd="auto"
          css={touchTargetCss}
          flexShrink={0}
          mt="-0.5"
          color="text.muted"
          borderRadius="md"
          _hover={{ color: 'text.default', bg: 'bg.subtle' }}
          _focusVisible={{
            outline: '2px solid',
            outlineColor: 'border.focus',
            outlineOffset: '2px',
          }}
        >
          <LuX />
        </ChakraToast.CloseTrigger>
      ) : null}
    </ChakraToast.Root>
  )
}
