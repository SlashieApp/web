import {
  Toaster as ChakraToaster,
  HStack,
  Portal,
  createToaster,
} from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useEffect, useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { AppToastHost, appToaster, showAppToast } from '@/utils/appToast'

import { Button } from '../Button/Button'
import { Toast, type UiToastType } from './Toast'

/**
 * Toast is rendered by a Chakra `Toaster`. These stories spin up a local toaster
 * and fire toasts on click so you can see real placement, stacking and motion.
 */
const demoToaster = createToaster({
  placement: 'top-end',
  overlap: true,
  gap: 12,
})

const samples: Record<UiToastType, { title: string; description: string }> = {
  success: {
    title: 'Quote sent',
    description: 'Sam the plumber has been notified. You pay them directly.',
  },
  error: {
    title: 'Couldn’t send quote',
    description: 'Check your connection and try again.',
  },
  info: {
    title: 'Task updated',
    description: 'Your task in Hackney is now visible to nearby workers.',
  },
  warning: {
    title: 'Card expiring soon',
    description: 'Update your payment method to keep Slashie Pro.',
  },
  loading: {
    title: 'Sending quote…',
    description: 'Posting your £120 quote to the customer.',
  },
}

function fire(type: UiToastType) {
  demoToaster.create({
    type,
    duration: type === 'loading' ? 4000 : 5000,
    closable: true,
    ...samples[type],
  })
}

const meta = {
  title: 'UI/Toast',
  component: Toast,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: { toast: { type: 'info', ...samples.info } },
} satisfies Meta<typeof Toast>

export default meta
type Story = StoryObj<typeof meta>

const TYPES: UiToastType[] = ['success', 'error', 'info', 'warning', 'loading']

/** Playground: buttons fire a live toast of each type. */
export const Playground: Story = {
  render: () => (
    <>
      <HStack gap={3} flexWrap="wrap">
        {TYPES.map((type) => (
          <Button
            key={type}
            variant={type === 'error' ? 'danger' : 'secondary'}
            onClick={() => fire(type)}
          >
            {type}
          </Button>
        ))}
      </HStack>
      <Portal>
        <ChakraToaster toaster={demoToaster} insetInline={{ mdDown: '4' }}>
          {(toast) => <Toast toast={toast} />}
        </ChakraToaster>
      </Portal>
    </>
  ),
}

type ShownToast = Parameters<typeof demoToaster.create>[0]

/**
 * Story-only host: its own toaster (so nothing leaks between stories) that
 * shows the given toasts straight away and never auto-dismisses them.
 */
function ShownToasts({ toasts }: { toasts: ShownToast[] }) {
  const [toaster] = useState(() =>
    createToaster({ placement: 'top-end', overlap: true, gap: 12 }),
  )
  useEffect(() => {
    toasts.forEach((toast, index) => {
      toaster.create({
        id: `story-toast-${index}`,
        duration: Number.POSITIVE_INFINITY,
        ...toast,
      })
    })
  }, [toaster, toasts])
  return (
    <ChakraToaster toaster={toaster} insetInline={{ mdDown: '4' }}>
      {(toast) => <Toast toast={toast} />}
    </ChakraToaster>
  )
}

/** Toasts are fixed to the viewport, so the Docs page renders them in an iframe. */
const toastDocs = {
  docs: { story: { inline: false, iframeHeight: 240 } },
} as const

const shown = (type: UiToastType): ShownToast => ({
  type,
  closable: true,
  ...samples[type],
})

/** Waits until every title is on screen (the toast animates in). */
const showsTitles =
  (...titles: string[]): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    for (const title of titles) {
      await waitFor(() => expect(canvas.getByText(title)).toBeVisible(), {
        timeout: 3000,
      })
    }
  }

const successToasts = [shown('success')]
const errorToasts = [shown('error')]
const infoToasts = [shown('info')]
const warningToasts = [shown('warning')]
const loadingToasts = [shown('loading')]

/** Success: green check indicator for a completed action. */
export const Success: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={successToasts} />,
  play: showsTitles(samples.success.title),
}

/** Error: red warning indicator for a failed action. */
export const ErrorState: Story = {
  name: 'Error',
  parameters: toastDocs,
  render: () => <ShownToasts toasts={errorToasts} />,
  play: showsTitles(samples.error.title),
}

/** Info: neutral notice with no indicator icon. */
export const Info: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={infoToasts} />,
  play: showsTitles(samples.info.title),
}

/** Warning: amber indicator for something that needs attention soon. */
export const Warning: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={warningToasts} />,
  play: showsTitles(samples.warning.title),
}

/** Loading: a spinner replaces the icon and the toast never auto-dismisses. */
export const Loading: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={loadingToasts} />,
  play: showsTitles(samples.loading.title),
}

const actionToasts: ShownToast[] = [
  {
    type: 'success',
    closable: true,
    title: 'Quote withdrawn',
    description: 'The customer has been told you are no longer available.',
    action: { label: 'Undo', onClick: () => {} },
  },
]

/** With action: a link-style button beside the message (such as Undo). */
export const WithAction: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={actionToasts} />,
  play: showsTitles('Quote withdrawn'),
}

const titleOnlyToasts: ShownToast[] = [
  { type: 'success', closable: true, title: 'Task saved' },
]

/** Title only: a single line with no description. */
export const TitleOnly: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={titleOnlyToasts} />,
  play: showsTitles('Task saved'),
}

const notClosableToasts: ShownToast[] = [
  { type: 'info', ...samples.info, closable: false },
]

/** Not closable: no dismiss button, so it only leaves on its own timer. */
export const NotClosable: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={notClosableToasts} />,
  play: showsTitles(samples.info.title),
}

const longToasts: ShownToast[] = [
  {
    type: 'warning',
    closable: true,
    title: 'Your payment method needs updating before the next billing date',
    description:
      'We could not charge the card ending 4242 for your Slashie Pro plan. Update it in your account settings within seven days to keep unlimited quotes and priority placement.',
  },
]

/** Long content: the title and description wrap and the toast grows taller. */
export const LongContent: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={longToasts} />,
  play: showsTitles(
    'Your payment method needs updating before the next billing date',
  ),
}

const stackedToasts = [shown('success'), shown('warning'), shown('info')]

/**
 * Stacked: several toasts at once pile up with the newest on top, and the edges
 * of the others behind it. Pointing at the pile opens it.
 */
export const Stacked: Story = {
  parameters: { docs: { story: { inline: false, iframeHeight: 320 } } },
  render: () => <ShownToasts toasts={stackedToasts} />,
  play: async (context) => {
    await showsTitles(samples.info.title)?.(context)
    const canvas = within(context.canvasElement)
    const older = [samples.success.title, samples.warning.title]
    for (const title of older) {
      await expect(canvas.getByText(title)).not.toBeVisible()
    }
    await userEvent.hover(canvas.getByText(samples.info.title))
    await showsTitles(...older)?.(context)
  },
}

/** Phone: the toast spans the narrow viewport with a 16px gutter. */
export const Mobile: Story = {
  parameters: toastDocs,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: () => <ShownToasts toasts={infoToasts} />,
  play: showsTitles(samples.info.title),
}

const centreY = (element: Element) => {
  const { top, height } = element.getBoundingClientRect()
  return top + height / 2
}

/**
 * Waits for the toast to settle (it animates in), then checks that its icon
 * (or spinner) and close button are centred on the first line of the title,
 * to half a pixel, however many lines the toast wraps to.
 */
const centredOnFirstLine =
  (title: string): Story['play'] =>
  async ({ canvasElement }) => {
    const text = await within(canvasElement).findByText(title)
    const toast = text.closest<HTMLElement>('[data-part="root"]')
    const icon = toast?.querySelector(':scope > svg, :scope > .chakra-spinner')
    if (!toast || !icon) throw new Error('No toast with an icon')
    const close = within(toast).getByRole('button', {
      name: 'Dismiss notification',
    })
    await waitFor(
      () => {
        const firstLine =
          text.getBoundingClientRect().top +
          Number.parseFloat(getComputedStyle(text).lineHeight) / 2
        expect(Math.abs(centreY(icon) - firstLine)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(centreY(close) - firstLine)).toBeLessThanOrEqual(0.5)
      },
      { timeout: 3000 },
    )
  }

const phone = { viewport: { value: 'mobile1', isRotated: false } } as const

const phoneTitleOnlyToasts: ShownToast[] = [
  { type: 'success', closable: true, title: 'Task saved' },
]

/** Phone, title only on one line: the icon and the close button centre on it. */
export const PhoneTitleOnly: Story = {
  parameters: toastDocs,
  globals: phone,
  render: () => <ShownToasts toasts={phoneTitleOnlyToasts} />,
  play: centredOnFirstLine('Task saved'),
}

const phoneTitleAndDescriptionToasts: ShownToast[] = [
  {
    type: 'error',
    closable: true,
    title: "Couldn't send",
    description: 'Check your connection.',
  },
]

/** Phone, title and description on one line each: both sit on the title's line. */
export const PhoneTitleAndDescription: Story = {
  parameters: toastDocs,
  globals: phone,
  render: () => <ShownToasts toasts={phoneTitleAndDescriptionToasts} />,
  play: centredOnFirstLine("Couldn't send"),
}

const phoneTitleWrapsToasts: ShownToast[] = [
  {
    type: 'warning',
    closable: true,
    title: 'Your payment method needs updating before the next billing date',
  },
]

/** Phone, a title that wraps to three lines with no description: the icon and the close button stay on the first line. */
export const PhoneTitleWraps: Story = {
  parameters: toastDocs,
  globals: phone,
  render: () => <ShownToasts toasts={phoneTitleWrapsToasts} />,
  play: centredOnFirstLine(
    'Your payment method needs updating before the next billing date',
  ),
}

/** Phone, long title and description: the icon and the close button stay on the title's first line, and the text wraps before the close button. */
export const PhoneLongContent: Story = {
  parameters: toastDocs,
  globals: phone,
  render: () => <ShownToasts toasts={longToasts} />,
  play: centredOnFirstLine(
    'Your payment method needs updating before the next billing date',
  ),
}

const phoneLoadingToasts: ShownToast[] = [
  {
    type: 'loading',
    closable: true,
    title: 'Sending quote…',
    description: samples.loading.description,
  },
]

/** Phone, loading: the spinner is the same size as the icons and sits on the title's line too. */
export const PhoneLoading: Story = {
  parameters: toastDocs,
  globals: phone,
  render: () => <ShownToasts toasts={phoneLoadingToasts} />,
  play: centredOnFirstLine('Sending quote…'),
}

/** Dismiss: the close button removes the toast from the screen. */
export const DismissRemovesToast: Story = {
  parameters: toastDocs,
  render: () => <ShownToasts toasts={infoToasts} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole(
        'button',
        { name: 'Dismiss notification' },
        { timeout: 3000 },
      ),
    )
    await waitFor(
      () => expect(canvas.queryByText(samples.info.title)).toBeNull(),
      {
        timeout: 3000,
      },
    )
  },
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const onAction = fn()

/** A taller pop-up behind a shorter one is no taller than it, and its words don't show. */
export const TallerBehindShorter: Story = {
  parameters: toastDocs,
  render: () => <AppToastHost />,
  play: async ({ canvasElement }) => {
    appToaster.remove()
    const page = within(canvasElement.ownerDocument.body)
    const boxOf = (words: HTMLElement) =>
      words.closest('[data-part="root"]') as HTMLElement
    const stay = { duration: Number.POSITIVE_INFINITY }
    showAppToast({
      title: 'Some photos didn’t upload',
      description: 'You can add them to your task now or later.',
      ...stay,
    })
    const tall = boxOf(await page.findByText('Some photos didn’t upload'))
    await waitFor(() => expect(tall).toBeVisible())
    await expect(getComputedStyle(tall.children[0]).opacity).toBe('1')

    showAppToast({ title: 'Link copied', type: 'success', ...stay })
    const short = boxOf(await page.findByText('Link copied'))
    await waitFor(() => expect(tall).toHaveAttribute('data-overlap'))
    await expect(getComputedStyle(tall).overflow).toBe('hidden')
    for (const part of tall.children) {
      await expect(getComputedStyle(part).opacity).toBe('0')
    }
    await waitFor(() =>
      expect(tall.offsetHeight).toBeLessThanOrEqual(short.offsetHeight),
    )
    appToaster.remove()
  },
}

/**
 * `showAppToast`, as the app calls it: a repeat replaces the pop-up and starts
 * its time again, and an action can be added to one that stays until closed.
 */
export const AppToasts: Story = {
  parameters: toastDocs,
  render: () => (
    <>
      <HStack gap={3} flexWrap="wrap">
        <Button
          variant="secondary"
          onClick={() =>
            showAppToast({ title: 'Couldn’t save', duration: 1500 })
          }
        >
          Fail again
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            showAppToast({
              title: 'Some photos didn’t upload',
              type: 'warning',
              duration: Number.POSITIVE_INFINITY,
              action: { label: 'Add photos', onClick: onAction },
            })
          }
        >
          With an action
        </Button>
      </HStack>
      <AppToastHost />
    </>
  ),
  play: async ({ canvasElement }) => {
    appToaster.remove()
    onAction.mockClear()
    const canvas = within(canvasElement)
    const page = within(canvasElement.ownerDocument.body)
    const fail = canvas.getByRole('button', { name: 'Fail again' })
    await expect(
      page.getByRole('region', { name: 'Notifications' }),
    ).toBeInTheDocument()

    await userEvent.click(fail)
    await pause(1000)
    await userEvent.click(fail)
    // Past the first one's 1.5s: the repeat is alone, with its own time.
    await pause(1000)
    await expect(page.getAllByText('Couldn’t save')).toHaveLength(1)
    await waitFor(() => expect(page.queryByText('Couldn’t save')).toBeNull(), {
      timeout: 3000,
    })

    await userEvent.click(
      canvas.getByRole('button', { name: 'With an action' }),
    )
    const add = await page.findByRole('button', { name: 'Add photos' })
    await waitFor(() => expect(add).toBeVisible())
    await userEvent.click(add)
    await expect(onAction).toHaveBeenCalledTimes(1)
    await waitFor(
      () => expect(page.queryByText('Some photos didn’t upload')).toBeNull(),
      { timeout: 3000 },
    )
  },
}
