'use client'

import { Box, type SystemStyleObject } from '@chakra-ui/react'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { IconType } from 'react-icons'
import {
  LuEye,
  LuLogIn,
  LuRepeat,
  LuRotateCcw,
  LuSearch,
  LuUserSearch,
} from 'react-icons/lu'

import { SHORT_MQ, WEB_MQ } from '@/theme/breakpoints'
import { safeArea } from '@/theme/safeArea'
import { sdlMotion } from '@/theme/styles'
import { useIsBrowser } from '@/utils/useIsBrowser'
import { Button, Link, MOBILE_BOTTOM_NAV_MAX_W } from '@ui'

import { downloadOrderReceiptPdf } from '@/content/reviews/downloadOrderReceipt'
import { useI11n } from '@/i18n/useI11n'
import { showAppToast } from '@/utils/appToast'

import { useTaskDetail } from '../../context/TaskDetailProvider'
import type { TaskDetailMainCtaModel } from '../../helpers/taskDetailMainCtaModel'
import {
  goToTaskQuotes,
  useTaskQuotesInFront,
} from '../../helpers/taskQuotesInFront'
import { usePinHeightVar } from '../../helpers/usePinHeightVar'
import bag from '../../i11n.json'
import type { TaskDetailPrimaryAction } from '../../views'
import { ReopenTaskDialog } from '../overview/ReopenTaskDialog'
import { TaskDetailSplitCta } from '../ui/TaskDetailSplitCta'
import { Reveal } from './Reveal'

const PIN_FADE_HEIGHT =
  'calc(8.5rem + env(safe-area-inset-bottom, 0px))' as const
/** On a short window the wash is the pin and 16px above it, or it is half the page. */
const PIN_FADE_HEIGHT_SHORT = 'calc(100% + 1rem)' as const

const SHORT_WINDOW = `@media ${SHORT_MQ}` as const

const surfaceVar = 'var(--chakra-colors-bg-surface, #FFFFFF)'

const reducedTransparencyQuery =
  '@media (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)' as const

const PIN_FADE_MASK = 'linear-gradient(to top, #000 45%, transparent 100%)'

/**
 * Blurred white wash that dissolves upward so scrolling cards fade under
 * the pin. The mask feathers the blur so it has no hard top edge.
 */
const pinFadeCss: SystemStyleObject = {
  background: `linear-gradient(to top, ${surfaceVar} 0%, color-mix(in srgb, ${surfaceVar} 80%, transparent) 38%, color-mix(in srgb, ${surfaceVar} 36%, transparent) 68%, transparent 100%)`,
  backdropFilter: 'blur(10px)',
  maskImage: PIN_FADE_MASK,
  WebkitMaskImage: PIN_FADE_MASK,
  [reducedTransparencyQuery]: {
    background: `linear-gradient(to top, ${surfaceVar} 0%, color-mix(in srgb, ${surfaceVar} 92%, transparent) 55%, transparent 100%)`,
    backdropFilter: 'none',
  },
  [SHORT_WINDOW]: { height: PIN_FADE_HEIGHT_SHORT },
}

/** The pin's own foot, over the home bar. A short window has no height to spare for it. */
const pinFootCss: SystemStyleObject = {
  paddingBottom: `calc(10px + ${safeArea.bottom})`,
  [SHORT_WINDOW]: { paddingBottom: `max(4px, ${safeArea.bottom})` },
}

/**
 * The pin steps aside while the quotes it goes to are in front of the reader
 * (`useTaskQuotesInFront`): it fades and drops 16px, and is out of the tab
 * order once it has gone. Its height stays, so the page under it does not
 * move. Reduced motion: it goes and comes back at once.
 */
function pinAsideCss(aside: boolean): SystemStyleObject {
  const { duration, easing } = sdlMotion
  const move = aside
    ? `${duration.base} ${easing.accelerate}`
    : `${duration.moderate} ${easing.decelerate}`
  return {
    opacity: aside ? 0 : 1,
    transform: aside ? 'translateY(16px)' : 'none',
    visibility: aside ? 'hidden' : 'visible',
    transition: `opacity ${move}, transform ${move}, visibility 0s linear ${aside ? duration.base : '0s'}`,
    '@media (prefers-reduced-motion: reduce)': {
      transform: 'none',
      transition: 'none',
    },
  }
}

function TaskDetailMainCtaFade() {
  return (
    <Box
      aria-hidden
      data-task-detail-main-cta-fade
      position="absolute"
      insetX={0}
      bottom={0}
      h={PIN_FADE_HEIGHT}
      pointerEvents="none"
      css={pinFadeCss}
    />
  )
}

/** Icons for the button-only actions. */
const BUTTON_ICONS: Partial<Record<TaskDetailPrimaryAction, IconType>> = {
  preview: LuEye,
  findWorker: LuUserSearch,
  signInToQuote: LuLogIn,
  repost: LuRepeat,
  reopen: LuRotateCcw,
  browseTasks: LuSearch,
}

/** The action renders as a lone button (no eyebrow and value card). */
export function isButtonOnlyMainCta(model: TaskDetailMainCtaModel): boolean {
  return model.presentation === 'button' || !model.content
}

/** Downloads the receipt for the viewer's booking, in place. */
function useReceiptDownload() {
  const { myOrder } = useTaskDetail()
  const reviews = useI11n(bag).reviews
  return () => {
    if (!myOrder) return
    void downloadOrderReceiptPdf(myOrder.id).catch(() => {
      showAppToast({ title: reviews.receiptFailed, type: 'error' })
    })
  }
}

function MainCtaControl({
  model,
  fill,
  onReopen,
  onDialog,
}: {
  model: TaskDetailMainCtaModel
  fill: boolean
  /** Opens the Reopen task confirm, which the page holds once. */
  onReopen: () => void
  /** Opens one of the booked worker's dialogs, which the task holds once. */
  onDialog: (dialog: NonNullable<TaskDetailMainCtaModel['dialog']>) => void
}) {
  const onReceipt = useReceiptDownload()
  const { dialog } = model

  if (isButtonOnlyMainCta(model) || !model.content) {
    const Icon = BUTTON_ICONS[model.action]
    // These two stay on the page: a confirm, and the quotes further along it.
    const onPage =
      model.action === 'reopen'
        ? onReopen
        : model.action === 'compareQuotes'
          ? goToTaskQuotes
          : null
    if (onPage) {
      return (
        <Button
          type="button"
          variant="primary"
          boxShadow={fill ? 'e3' : 'none'}
          w={fill ? 'full' : undefined}
          onClick={onPage}
        >
          {Icon ? <Icon aria-hidden /> : null}
          {model.buttonLabel}
        </Button>
      )
    }
    return (
      <Button
        asChild
        variant="primary"
        boxShadow={fill ? 'e3' : 'none'}
        w={fill ? 'full' : undefined}
      >
        <Link href={model.href ?? ''} _hover={{ textDecoration: 'none' }}>
          {Icon ? <Icon aria-hidden /> : null}
          {model.buttonLabel}
        </Link>
      </Button>
    )
  }

  return (
    <TaskDetailSplitCta
      eyebrow={model.content.eyebrow}
      value={model.content.value}
      meta={model.content.meta}
      note={model.content.note}
      fullWidth={fill || model.presentation === 'quoted'}
      raised={fill}
      action={{
        label: model.buttonLabel,
        href: model.href,
        // The pin floats over the page and keeps its shadow; beside the title
        // on desktop the control is flat, as Home's inline controls are.
        onClick: dialog
          ? () => onDialog(dialog)
          : model.receipt
            ? onReceipt
            : undefined,
      }}
    />
  )
}

/**
 * The view's primary action. Compact (phone + tablet): fixed to the viewport
 * bottom. Web: right end of the title row. Reopen task asks first, in one
 * dialog for both. The pinned Compare quotes steps aside while the quotes are
 * what the reader is looking at (FE-682).
 */
export function TaskDetailMainCta() {
  const { mainCta, openInvoiceDialog, setOnTheWayOpen } = useTaskDetail()
  const isBrowser = useIsBrowser()
  const [reopenOpen, setReopenOpen] = useState(false)
  // The dialogs are the task's (the provider mounts them), not this button's.
  const onDialog = (dialog: NonNullable<TaskDetailMainCtaModel['dialog']>) => {
    if (dialog === 'onTheWay') setOnTheWayOpen(true)
    else openInvoiceDialog(dialog === 'sendInvoice' ? 'send' : 'paid')
  }
  const pinRef = useRef<HTMLDivElement>(null)
  usePinHeightVar(pinRef)
  const aside = useTaskQuotesInFront(mainCta?.action === 'compareQuotes')

  if (!mainCta) return null

  const onReopen = () => setReopenOpen(true)
  const webControl = (
    <MainCtaControl
      model={mainCta}
      fill={false}
      onReopen={onReopen}
      onDialog={onDialog}
    />
  )
  const pinControl = (
    <MainCtaControl
      model={mainCta}
      fill
      onReopen={onReopen}
      onDialog={onDialog}
    />
  )

  const compactPin = (
    <Box
      ref={pinRef}
      data-task-detail-main-cta
      data-task-detail-pin={mainCta.presentation}
      data-aside={aside ? '' : undefined}
      css={{
        display: 'block',
        [`@media screen and ${WEB_MQ}`]: { display: 'none' },
        ...pinAsideCss(aside),
      }}
      position="fixed"
      insetX={0}
      bottom={0}
      zIndex={25}
      pointerEvents="none"
    >
      <TaskDetailMainCtaFade />
      <Box position="relative" px={2} pt={2} css={pinFootCss}>
        <Reveal>
          <Box
            pointerEvents="auto"
            display="flex"
            flexDirection="column"
            alignItems="stretch"
            w="full"
            maxW={MOBILE_BOTTOM_NAV_MAX_W}
            mx="auto"
          >
            {pinControl}
          </Box>
        </Reveal>
      </Box>
    </Box>
  )

  return (
    <>
      <Box
        data-task-detail-main-cta
        data-task-detail-pin={mainCta.presentation}
        display={{ base: 'none', lg: 'flex' }}
        justifyContent="flex-end"
        w="full"
        minW={0}
      >
        {webControl}
      </Box>
      {isBrowser ? createPortal(compactPin, document.body) : compactPin}
      {mainCta.action === 'reopen' ? (
        <ReopenTaskDialog open={reopenOpen} onOpenChange={setReopenOpen} />
      ) : null}
    </>
  )
}
