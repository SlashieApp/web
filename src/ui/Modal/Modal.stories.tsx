import { Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { KEYBOARD_VAR } from '@/theme/safeArea'
import { formSpace } from '@/theme/styles'
import { AppToastHost, appToaster } from '@/utils/appToast'

import { Button } from '../Button'
import { FormField } from '../FormField/FormField'
import { gapBelow, gapBeside, heightOf } from '../FormField/formGap.testing'
import { FormStack } from '../FormStack/FormStack'
import { Input } from '../Input/Input'
import { Modal, ModalActions, ModalButton } from './Modal'
import { errorSayer, useDialogError } from './useDialogError'

const meta = {
  title: 'UI/Modal',
  component: Modal,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: {
    open: false,
    onOpenChange: () => {},
    title: 'Modal',
    size: 'md',
    submitLoading: false,
    submitDisabled: false,
    hideFooter: false,
    children: null,
  },
  argTypes: {
    title: { control: 'text' },
    size: {
      control: 'inline-radio',
      options: ['sm', 'md', 'lg'],
      description: 'Max-width preset.',
    },
    submitLabel: { control: 'text' },
    submitVariant: {
      control: 'inline-radio',
      options: ['primary', 'danger'],
      description:
        'The primary button: green, or red for a destructive action.',
    },
    cancelLabel: { control: 'text' },
    backLabel: { control: 'text' },
    submitLoading: { control: 'boolean' },
    submitDisabled: { control: 'boolean' },
    hideFooter: { control: 'boolean' },
    onOpenChange: { action: 'openChange' },
    onSubmit: { action: 'submit' },
    onCancel: { action: 'cancel' },
    onBack: { action: 'back' },
    children: { control: false, table: { disable: true } },
    footer: { control: false, table: { disable: true } },
  },
} satisfies Meta<typeof Modal>

export default meta

type Story = StoryObj<typeof meta>

/** A self-opening wrapper so each story has a trigger button + controlled open state. */
function ModalDemo({
  triggerLabel = 'Open modal',
  triggerVariant = 'primary',
  initialOpen = false,
  children,
  ...args
}: Omit<React.ComponentProps<typeof Modal>, 'open' | 'onOpenChange'> & {
  triggerLabel?: string
  triggerVariant?: React.ComponentProps<typeof Button>['variant']
  /** Start with the dialog showing (for the "open" stories). */
  initialOpen?: boolean
}) {
  const [open, setOpen] = useState(initialOpen)
  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        m={6}
        onClick={() => setOpen(true)}
      >
        {triggerLabel}
      </Button>
      <Modal
        {...args}
        open={open}
        onOpenChange={setOpen}
        // The Controls panel injects action handlers for these, which would
        // stop Cancel and Back from closing the demo, so log and then close.
        onCancel={() => {
          args.onCancel?.()
          setOpen(false)
        }}
        onBack={() => {
          args.onBack?.()
          setOpen(false)
        }}
        onSubmit={(form) => {
          args.onSubmit?.(form)
          setOpen(false)
        }}
      >
        {children}
      </Modal>
    </>
  )
}

/** Default: title + body copy + primary/secondary footer actions. */
export const Default: Story = {
  args: {
    title: 'Add contact phone number',
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Verify phone number">
      <Stack gap={4}>
        <Text fontSize="sm" color="text.muted" lineHeight="tall">
          We will text a 6-digit code to confirm your number before you can
          quote on tasks.
        </Text>
        <FormField label="Mobile number">
          <Input placeholder="+44 7700 900000" />
        </FormField>
      </Stack>
    </ModalDemo>
  ),
}

/** Submit disabled: primary action is inert until the form is valid. */
export const SubmitDisabled: Story = {
  args: {
    title: 'Change email address',
    submitLabel: 'Save',
    submitDisabled: true,
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Update email" triggerVariant="secondary">
      <FormField
        label="New email"
        helperText="Enter a new address to enable Save."
      >
        <Input type="email" placeholder="you@example.com" />
      </FormField>
    </ModalDemo>
  ),
}

/** Loading: primary action shows a spinner while the request is in flight. */
export const SubmitLoading: Story = {
  args: {
    title: 'Submitting quote',
    submitLabel: 'Send quote',
    submitLoading: true,
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Send quote">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        Hang tight while we send your quote to the customer.
      </Text>
    </ModalDemo>
  ),
}

/** Error: the field surfaces a validation error tied via aria-describedby. */
export const FieldError: Story = {
  args: {
    title: 'Change email address',
    submitLabel: 'Save',
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Update email" triggerVariant="secondary">
      <FormField
        label="New email"
        errorText="That does not look like a valid email address."
      >
        <Input type="email" defaultValue="not-an-email" />
      </FormField>
    </ModalDemo>
  ),
}

/** Back-style secondary action (multi-step flows). */
export const WithBackAction: Story = {
  args: {
    title: 'Confirm details',
    submitLabel: 'Confirm',
    backLabel: 'Back',
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Continue">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        Step 2 of 2. Review your details before confirming.
      </Text>
    </ModalDemo>
  ),
}

/** No footer: caller renders its own actions inside the body. */
export const NoFooter: Story = {
  args: {
    title: 'Quick note',
    hideFooter: true,
  },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Open note">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        This dialog hides the default footer; close it with the X, ESC, or by
        clicking the scrim.
      </Text>
    </ModalDemo>
  ),
}

/** AllVariants: every size rendered side-by-side as independent triggers. */
export const AllVariants: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <Stack direction={{ base: 'column', md: 'row' }} gap={2} p={4} wrap="wrap">
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <ModalDemo
          key={size}
          title={`Size: ${size}`}
          size={size}
          submitLabel="Confirm"
          triggerLabel={`Open ${size}`}
          triggerVariant="secondary"
        >
          <Text fontSize="sm" color="text.muted" lineHeight="tall">
            The {size} preset constrains the dialog max-width. Body copy uses
            text.muted; the surface and border reference SDL semantic roles.
          </Text>
        </ModalDemo>
      ))}
    </Stack>
  ),
}

const verifyPhoneBody = (
  <Stack gap={4}>
    <Text fontSize="sm" color="text.muted" lineHeight="tall">
      We will text a 6-digit code to confirm your number before you can quote on
      tasks.
    </Text>
    <FormField label="Mobile number">
      <Input placeholder="+44 7700 900000" />
    </FormField>
  </Stack>
)

const emailBody = (
  <FormField label="New email" helperText="Enter a new address to enable Save.">
    <Input type="email" placeholder="you@example.com" />
  </FormField>
)

/** Overlay stories render in an iframe on the Docs page so they never cover it. */
const overlayDocs = {
  docs: { story: { inline: false, iframeHeight: 560 } },
} as const

const phoneDescription =
  'We will text a 6-digit code to confirm your number before you can quote on tasks.'

/** The open dialog and the parts of its frame (FE-481 form spacing). */
async function openFrame(canvasElement: HTMLElement, name: string) {
  const page = within(canvasElement.ownerDocument.body)
  const dialog = await page.findByRole('dialog', { name }, { timeout: 3000 })
  await waitFor(() => expect(dialog).toBeVisible(), { timeout: 3000 })
  // The dialog rises in: measure once it has settled.
  await waitFor(() => expect(dialog.getAnimations()).toHaveLength(0), {
    timeout: 3000,
  })
  const part = (cls: string) => dialog.querySelector(cls) as HTMLElement | null
  return {
    dialog,
    title: within(dialog).getByRole('heading', { name }),
    header: part('.chakra-dialog__header') as HTMLElement,
    body: part('.chakra-dialog__body') as HTMLElement,
    footer: part('.chakra-dialog__footer'),
  }
}

/** The FormField root of a field, from its label. */
function fieldOf(dialog: HTMLElement, label: string) {
  return within(dialog).getByText(label, { selector: 'label' })
    .parentElement as HTMLElement
}

/** Form fields in the frame: two fields 20 apart, as a `FormStack` lays them. */
const phoneForm = (
  <FormStack>
    <FormField label="Mobile number">
      <Input placeholder="+44 7700 900000" />
    </FormField>
    <FormField label="Name on the account">
      <Input placeholder="Alex Morgan" />
    </FormField>
  </FormStack>
)

/** Open: the default dialog already showing, Cancel plus primary action. */
export const Open: Story = {
  parameters: overlayDocs,
  args: { title: 'Add contact phone number', submitLabel: 'Send code' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const dialog = await page.findByRole(
      'dialog',
      { name: 'Add contact phone number' },
      { timeout: 3000 },
    )
    await waitFor(() => expect(dialog).toBeVisible(), { timeout: 3000 })
    await expect(
      within(dialog).getByRole('button', { name: 'Send code' }),
    ).toBeEnabled()
    await expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toBeVisible()
  },
}

/** On a Chinese page the default Cancel is in Chinese too (FE-713). */
export const OpenChinese: Story = {
  parameters: {
    ...overlayDocs,
    nextjs: { navigation: { pathname: '/zh-hk/tasks' } },
  },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  args: { title: '新增聯絡電話', submitLabel: '發送驗證碼' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="驗證電話號碼">
      {verifyPhoneBody}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const dialog = await page.findByRole(
      'dialog',
      { name: '新增聯絡電話' },
      { timeout: 3000 },
    )
    await waitFor(() => expect(dialog).toBeVisible(), { timeout: 3000 })
    await expect(
      within(dialog).getByRole('button', { name: '取消' }),
    ).toBeVisible()
    await expect(
      within(dialog).queryByRole('button', { name: 'Cancel' }),
    ).toBeNull()
  },
}

/** Interaction: the trigger opens the dialog and Cancel closes it again. */
export const OpensAndCancels: Story = {
  args: { title: 'Add contact phone number', submitLabel: 'Send code' },
  render: (args) => (
    <ModalDemo {...args} triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Verify phone number' }),
    )
    const dialog = await page.findByRole(
      'dialog',
      { name: 'Add contact phone number' },
      { timeout: 3000 },
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull(), {
      timeout: 3000,
    })
  },
}

/** Enter in a field submits, like the primary button. */
export const EnterSubmits: Story = {
  args: {
    title: 'Add contact phone number',
    submitLabel: 'Send code',
    onSubmit: fn(),
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const dialog = await page.findByRole(
      'dialog',
      { name: 'Add contact phone number' },
      { timeout: 3000 },
    )
    await userEvent.type(
      within(dialog).getByRole('textbox'),
      '07700900123{Enter}',
    )
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1))
  },
}

/** Open, small: the 400px width preset. */
export const OpenSmall: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Add contact phone number',
    size: 'sm',
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
}

/** Open, large: the 560px width preset. */
export const OpenLarge: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Add contact phone number',
    size: 'lg',
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
}

/** Open, submit disabled: primary action inert until the form is valid. */
export const OpenSubmitDisabled: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Change email address',
    submitLabel: 'Save',
    submitDisabled: true,
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Update email">
      {emailBody}
    </ModalDemo>
  ),
}

/** Open, submitting: the primary action spins while the request runs. */
export const OpenSubmitLoading: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Submitting quote',
    submitLabel: 'Send quote',
    submitLoading: true,
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Send quote">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        Hang tight while we send your quote to the customer.
      </Text>
    </ModalDemo>
  ),
}

/** Open with a field error: the message is tied to the input. */
export const OpenFieldError: Story = {
  parameters: overlayDocs,
  args: { title: 'Change email address', submitLabel: 'Save' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Update email">
      <FormField
        label="New email"
        errorText="That does not look like a valid email address."
      >
        <Input type="email" defaultValue="not-an-email" />
      </FormField>
    </ModalDemo>
  ),
}

/** Open with a back action: Back replaces Cancel in multi-step flows. */
export const OpenWithBackAction: Story = {
  parameters: overlayDocs,
  args: { title: 'Confirm details', submitLabel: 'Confirm', backLabel: 'Back' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Continue">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        Step 2 of 2. Review your details before confirming.
      </Text>
    </ModalDemo>
  ),
}

/** Open, custom cancel label: the secondary action reads "Keep editing". */
export const OpenCustomCancelLabel: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Discard your changes?',
    submitLabel: 'Discard',
    cancelLabel: 'Keep editing',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Close editor">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        You have unsaved changes to this task. They will be lost if you leave.
      </Text>
    </ModalDemo>
  ),
}

/** Open without a footer: close with the X, ESC or the scrim. */
export const OpenNoFooter: Story = {
  parameters: overlayDocs,
  args: { title: 'Quick note', hideFooter: true },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Open note">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        This dialog hides the default footer; close it with the X, ESC, or by
        clicking the scrim.
      </Text>
    </ModalDemo>
  ),
}

/** Open, destructive: `submitVariant="danger"` makes the action button red. */
export const OpenDestructive: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Delete this task?',
    cancelLabel: 'Keep task',
    submitLabel: 'Delete task',
    submitVariant: 'danger',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Delete task">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        Workers who have already quoted will be told it was removed. This cannot
        be undone.
      </Text>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const dialog = await page.findByRole('dialog', {
      name: 'Delete this task?',
    })
    await waitFor(() => expect(dialog).toBeVisible(), { timeout: 3000 })
    await expect(
      within(dialog).getByRole('button', { name: 'Keep task' }),
    ).toBeVisible()
    await expect(
      within(dialog).getByRole('button', { name: 'Delete task' }),
    ).toBeVisible()
  },
}

const houseRules = [
  'Agree the price and the scope of work in the quote before anyone starts.',
  'Meet in a public or well-lit place for the first hand-over, and bring a friend if you can.',
  'Pay the worker directly once the job is finished and you are happy with it.',
  'Keep every message inside Slashie, so there is a record if something goes wrong.',
  'Tell us straight away if a worker asks for money up front or a deposit by bank transfer.',
  'Take photos of the work before and after, and keep receipts for any materials.',
  'If a job needs a licensed tradesperson, ask to see their certificate first.',
  'Leave a review afterwards so the next customer knows what to expect.',
  'Check that the worker’s name and photo match the profile you booked.',
  'Clear the work area of valuables and keep pets in another room.',
  'Agree how rubbish and leftover materials will be taken away.',
  'Ask for a receipt that lists labour and materials separately.',
  'Report any damage within 48 hours, with photos, through the task page.',
  'Cancel at least 24 hours ahead if your plans change, so the worker can re-book the slot.',
]

/** Open with long content: the dialog stops at the viewport and the body scrolls between the header and the buttons. */
export const OpenLongContent: Story = {
  parameters: overlayDocs,
  args: { title: 'Before you accept this quote', submitLabel: 'Accept quote' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Accept quote">
      {houseRules.map((rule, index) => (
        <Text key={rule} fontSize="sm" color="text.muted" lineHeight="tall">
          {index + 1}. {rule}
        </Text>
      ))}
    </ModalDemo>
  ),
}

/** Open with a long title: the heading wraps onto a second line. */
export const OpenLongTitle: Story = {
  parameters: overlayDocs,
  args: {
    title:
      'Are you sure you want to withdraw your quote for the garden fence repair in Hackney?',
    submitLabel: 'Withdraw quote',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Withdraw quote">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        The customer will be told you are no longer available.
      </Text>
    </ModalDemo>
  ),
}

/** Phone, open: the dialog fills the narrow viewport with 16px of margin. */
export const OpenMobile: Story = {
  parameters: overlayDocs,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { title: 'Add contact phone number', submitLabel: 'Send code' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {verifyPhoneBody}
    </ModalDemo>
  ),
}

/** A form's dialog on a phone 390 by 844. */
const sheetStory = {
  ...viewportOf('phone 390 by 844', 390, 844),
  parameters: {
    ...viewportOf('phone 390 by 844', 390, 844).parameters,
    ...overlayDocs,
  },
  args: {
    title: 'Add contact phone number',
    submitLabel: 'Send code',
    sheetOnPhones: true,
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
} satisfies Story

/** Where an open dialog came from, and by which keyframes. */
const entranceOf = (dialog: HTMLElement) => {
  const style = getComputedStyle(dialog)
  return [style.animationName, style.getPropertyValue('--dialog-from')]
}

/**
 * A dialog with fields, on a phone (`sheetOnPhones`): the screen's width, on
 * its foot, with a drawer's 16 at the sides. Only the top corners are round, and
 * it rises from under the screen.
 */
export const OpenSheetOnPhone: Story = {
  ...sheetStory,
  play: async ({ canvasElement }) => {
    const { dialog, title, footer } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const panel = dialog.getBoundingClientRect()
    await expect(panel.left).toBe(0)
    await expect(panel.right).toBe(390)
    await expect(Math.round(panel.bottom)).toBe(844)
    const style = getComputedStyle(dialog)
    await expect(style.borderBottomLeftRadius).toBe('0px')
    await expect(style.borderTopLeftRadius).not.toBe('0px')
    await expect(title.getBoundingClientRect().left).toBe(16)
    const send = within(footer as HTMLElement).getByRole('button', {
      name: 'Send code',
    })
    await expect(panel.right - send.getBoundingClientRect().right).toBe(16)
    await expect(entranceOf(dialog)).toEqual([
      'sdl-dialog-in',
      'translateY(100%) scale(1)',
    ])
  },
}

/** The same with an iPhone's keyboard over the foot of the page: the sheet ends at the keyboard, its buttons in view. */
export const OpenSheetAboveKeyboard: Story = {
  ...sheetStory,
  beforeEach: () => {
    const { style } = document.documentElement
    style.setProperty(KEYBOARD_VAR, '336px')
    return () => style.removeProperty(KEYBOARD_VAR)
  },
  play: async ({ canvasElement }) => {
    const { dialog } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    await expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(
      844 - 336,
    )
    await expect(dialog.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    await expect(send.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      844 - 336 - 16,
    )
  },
}

/** From 480 wide the same dialog is centred, with 16 around it. */
export const OpenSheetCentredFrom480: Story = {
  ...sheetStory,
  ...viewportOf('480 wide', 480, 900),
  parameters: {
    ...viewportOf('480 wide', 480, 900).parameters,
    ...overlayDocs,
  },
  play: async ({ canvasElement }) => {
    const { dialog } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const panel = dialog.getBoundingClientRect()
    await expect(panel.left).toBe(16)
    await expect(panel.right).toBe(480 - 16)
    await expect(panel.bottom).toBeLessThan(900 - 16)
    await expect(getComputedStyle(dialog).borderBottomLeftRadius).not.toBe(
      '0px',
    )
    // The same keyframes, so an open dialog does not arrive again when the
    // window crosses 480.
    await expect(entranceOf(dialog)).toEqual(['sdl-dialog-in', ''])
  },
}

/**
 * Open with a description: the title block is the title, the description 8
 * under it, then 24 to the first field. Fields sit 20 apart, and the last field
 * is 20 above the buttons. Neither the header nor the footer has a dividing
 * line.
 */
export const OpenWithDescription: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Add contact phone number',
    description: phoneDescription,
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title, header, footer } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const description = within(dialog).getByText(phoneDescription)
    const first = fieldOf(dialog, 'Mobile number')
    const last = fieldOf(dialog, 'Name on the account')
    const send = within(dialog).getByRole('button', { name: 'Send code' })

    await expect(gapBelow(title, description)).toBe(formSpace.titleToSubtitle)
    await expect(gapBelow(description, first)).toBe(formSpace.headerToBody)
    await expect(gapBelow(first, last)).toBe(formSpace.fieldGap)
    await expect(gapBelow(last, send)).toBe(formSpace.bodyToAction)

    await expect(getComputedStyle(header).borderBottomWidth).toBe('0px')
    await expect(getComputedStyle(footer as HTMLElement).borderTopWidth).toBe(
      '0px',
    )
    // The description is the dialog's accessible description.
    await expect(dialog).toHaveAccessibleDescription(phoneDescription)
    // A body that fits has nothing under the bar: no edge line at rest.
    await expect(getComputedStyle(footer as HTMLElement).boxShadow).toBe('none')
  },
}

/**
 * A lead-in that introduces a list: the sentence is the description and the
 * list stays the body, but the dialog is described by both (`describedBy`), so
 * a screen reader hears the sentence and then what it introduces when the
 * dialog opens, not a lead-in that ends on a colon. The layout is the same as
 * without it: the description 8 under the title, the list 24 under that.
 */
export const OpenDescriptionIntroducesList: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Remove the shelf',
    description: 'Here is what happens:',
    describedBy: 'shelf-consequences',
    size: 'sm',
    submitLabel: 'Remove',
    submitVariant: 'danger',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Remove the shelf">
      <ul id="shelf-consequences">
        <li>The shelf comes off the wall.</li>
        <li>The brackets stay where they are.</li>
      </ul>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title } = await openFrame(canvasElement, 'Remove the shelf')
    const sentence = within(dialog).getByText('Here is what happens:')
    const list = dialog.querySelector('ul') as HTMLElement

    // The sentence first, then the list: both ids resolve.
    const ids = (dialog.getAttribute('aria-describedby') ?? '').split(' ')
    await expect(ids).toHaveLength(2)
    await expect(dialog.ownerDocument.getElementById(ids[0])).toBe(sentence)
    await expect(dialog.ownerDocument.getElementById(ids[1])).toBe(list)
    await expect(dialog).toHaveAccessibleDescription(
      expect.stringMatching('^Here is what happens:'),
    )
    await expect(dialog).toHaveAccessibleDescription(
      expect.stringContaining('The brackets stay where they are.'),
    )

    // Layout as with a plain description.
    await expect(gapBelow(title, sentence)).toBe(formSpace.titleToSubtitle)
    await expect(gapBelow(sentence, list)).toBe(formSpace.headerToBody)
  },
}

/** Open with no description: the title, then 24 to the first field. */
export const OpenWithoutDescription: Story = {
  parameters: overlayDocs,
  args: { title: 'Change email address', submitLabel: 'Save' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Update email">
      <FormStack>
        <FormField label="New email">
          <Input type="email" placeholder="you@example.com" />
        </FormField>
      </FormStack>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title } = await openFrame(
      canvasElement,
      'Change email address',
    )
    const field = fieldOf(dialog, 'New email')
    const save = within(dialog).getByRole('button', { name: 'Save' })

    await expect(gapBelow(title, field)).toBe(formSpace.headerToBody)
    await expect(gapBelow(field, save)).toBe(formSpace.bodyToAction)
  },
}

/**
 * A confirm that is one sentence: the sentence is the `description` (8 under
 * the title, and the dialog's accessible description, so it is heard when the
 * dialog opens) and there is no body. The buttons are 24 under it, the
 * header's step to the next block, with no extra body padding on top of that.
 */
export const OpenDescriptionOnly: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Cancel this task?',
    description: 'Workers won’t be able to send quotes any more.',
    size: 'sm',
    submitLabel: 'Cancel task',
    submitVariant: 'danger',
    cancelLabel: 'Keep task',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Cancel the task" />
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title } = await openFrame(
      canvasElement,
      'Cancel this task?',
    )
    const sentence = within(dialog).getByText(/Workers won’t be able/)
    const keep = within(dialog).getByRole('button', { name: 'Keep task' })
    const body = dialog.querySelector('.chakra-dialog__body') as HTMLElement

    await expect(dialog).toHaveAccessibleDescription(
      'Workers won’t be able to send quotes any more.',
    )
    await expect(gapBelow(title, sentence)).toBe(formSpace.titleToSubtitle)
    await expect(gapBelow(sentence, keep)).toBe(formSpace.headerToBody)
    // Nothing in the body: it is only the step from the header to the bar.
    await expect(body.children).toHaveLength(0)
    await expect(heightOf(body)).toBe(formSpace.headerToBody)
  },
}

/**
 * Open with two blocks that are direct children of the frame (a note and a
 * form): they are one field apart (20), as a FormStack lays its fields, not
 * the old 24.
 */
export const OpenDirectChildrenAreOneFieldApart: Story = {
  parameters: overlayDocs,
  args: { title: 'Change email address', submitLabel: 'Save' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Update email">
      <Text>We will send a link to the new address.</Text>
      <FormStack>
        <FormField label="New email">
          <Input type="email" placeholder="you@example.com" />
        </FormField>
      </FormStack>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog } = await openFrame(canvasElement, 'Change email address')
    const note = within(dialog).getByText(
      'We will send a link to the new address.',
    )
    const field = fieldOf(dialog, 'New email')
    await expect(gapBelow(note, field)).toBe(formSpace.fieldGap)
  },
}

/** A field error is part of its field: the 20 to the buttons is below it. */
export const OpenErrorAboveButtons: Story = {
  parameters: overlayDocs,
  args: { title: 'Change email address', submitLabel: 'Save' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Update email">
      <FormStack>
        <FormField
          label="New email"
          errorText="That does not look like a valid email address."
        >
          <Input type="email" defaultValue="not-an-email" />
        </FormField>
      </FormStack>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog } = await openFrame(canvasElement, 'Change email address')
    const field = fieldOf(dialog, 'New email')
    const save = within(dialog).getByRole('button', { name: 'Save' })
    await expect(gapBelow(field, save)).toBe(formSpace.bodyToAction)
  },
}

/**
 * Open, tall body: the dialog stops at the viewport, the body scrolls between
 * the header and the button bar, and the bar stays where it is. Scrolled to the
 * end, the last line is 20 above the buttons.
 */
export const OpenBarStaysPut: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Before you accept this quote',
    description: 'Read these through first.',
    submitLabel: 'Accept quote',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Accept quote">
      {[...houseRules, ...houseRules].map((rule, index) => (
        <Text
          // biome-ignore lint/suspicious/noArrayIndexKey: the rules repeat
          key={index}
          fontSize="sm"
          color="text.muted"
          lineHeight="tall"
        >
          {index + 1}. {rule}
        </Text>
      ))}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, header, body } = await openFrame(
      canvasElement,
      'Before you accept this quote',
    )
    const accept = within(dialog).getByRole('button', { name: 'Accept quote' })
    const viewportHeight = canvasElement.ownerDocument.defaultView?.innerHeight

    // The dialog fits the viewport, and the body is what scrolls.
    const box = dialog.getBoundingClientRect()
    await expect(box.top).toBeGreaterThanOrEqual(0)
    await expect(box.bottom).toBeLessThanOrEqual(viewportHeight ?? 0)
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)

    const headerTop = header.getBoundingClientRect().top
    const acceptTop = accept.getBoundingClientRect().top
    body.scrollTop = body.scrollHeight
    await waitFor(() =>
      expect(body.scrollTop + body.clientHeight).toBeGreaterThanOrEqual(
        body.scrollHeight - 1,
      ),
    )
    // Header and bar did not move; the last rule is 20 above the button.
    await expect(header.getBoundingClientRect().top).toBe(headerTop)
    await expect(accept.getBoundingClientRect().top).toBe(acceptTop)
    const rules = within(body).getAllByText(/^\d+\. /)
    const last = rules[rules.length - 1] as HTMLElement
    // A scroll position is a whole number and the layout is not, so the end
    // of the scroll can sit up to half a pixel off.
    await expect(gapBelow(last, accept)).toBeCloseTo(formSpace.bodyToAction, 0)
  },
}

/**
 * The same long body, and what shows that there is more: while the body can
 * scroll further, the bar has a hairline on its top edge (the frame's own
 * border colour, drawn above the bar, so nothing moves); at the end of the
 * scroll it goes, and the bar is where it was. A body that fits has no line.
 */
export const OpenBarEdgeWhileScrolling: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Before you accept this quote',
    description: 'Read these through first.',
    submitLabel: 'Accept quote',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Accept quote">
      {[...houseRules, ...houseRules].map((rule, index) => (
        <Text
          // biome-ignore lint/suspicious/noArrayIndexKey: the rules repeat
          key={index}
          fontSize="sm"
          color="text.muted"
          lineHeight="tall"
        >
          {index + 1}. {rule}
        </Text>
      ))}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, body, footer } = await openFrame(
      canvasElement,
      'Before you accept this quote',
    )
    const bar = footer as HTMLElement
    const edge = () => getComputedStyle(bar).boxShadow
    const rule = getComputedStyle(dialog).borderTopColor
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)

    // Top of the scroll: more below, so the bar's edge shows, in the frame's colour.
    await waitFor(() => expect(edge()).not.toBe('none'))
    await expect(edge()).toContain(rule)
    await expect(edge()).toMatch(/0px -1px 0px 0px$/)
    const barTop = bar.getBoundingClientRect().top

    // Part way: still more below.
    body.scrollTop = Math.floor((body.scrollHeight - body.clientHeight) / 2)
    await waitFor(() => expect(edge()).not.toBe('none'))

    // End of the scroll: nothing more, so no line; the bar did not move.
    body.scrollTop = body.scrollHeight
    await waitFor(() => expect(edge()).toBe('none'))
    await expect(bar.getBoundingClientRect().top).toBe(barTop)

    // Back up: it returns.
    body.scrollTop = 0
    await waitFor(() => expect(edge()).not.toBe('none'))
  },
}

/** Open with no footer: the body ends 24 above the dialog's edge, as it did. */
export const OpenNoFooterEnds: Story = {
  parameters: overlayDocs,
  args: { title: 'Quick note', hideFooter: true },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Open note">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        This dialog hides the default footer.
      </Text>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, body } = await openFrame(canvasElement, 'Quick note')
    const note = within(dialog).getByText(
      'This dialog hides the default footer.',
    )
    await expect(
      Math.round(
        body.getBoundingClientRect().bottom -
          note.getBoundingClientRect().bottom,
      ),
    ).toBe(24)
  },
}

/**
 * A viewport of the given size (Storybook's own presets are 320 by 568 and up).
 * Spread it into a story: `{ ...viewportOf('narrow', 320, 256) }`.
 */
function viewportOf(name: string, width: number, height: number) {
  return {
    parameters: {
      viewport: {
        options: {
          [name]: {
            name,
            styles: { width: `${width}px`, height: `${height}px` },
            type: 'mobile',
          },
        },
      },
    },
    globals: { viewport: { value: name, isRotated: false } },
  } as const
}

/**
 * The frame: the buttons of the bar are 48 tall, like the fields (the spec's
 * `controlHeight`); the title is 28 under the panel's top with the close button
 * in its row, centred on it, the 20px glyph on the content's right edge and the
 * 44px target reaching 12 into the panel's padding, as in `Drawer`.
 */
export const OpenFrame: Story = {
  parameters: overlayDocs,
  args: {
    title: 'Add contact phone number',
    description: phoneDescription,
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog, title, header } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    await expect(heightOf(send)).toBe(formSpace.controlHeight)
    await expect(heightOf(cancel)).toBe(formSpace.controlHeight)

    const close = within(dialog).getByRole('button', { name: 'Close' })
    const panel = dialog.getBoundingClientRect()
    const titleBox = title.getBoundingClientRect()
    const closeBox = close.getBoundingClientRect()
    const headerBox = header.getBoundingClientRect()
    // The panel has a 1px border: the title is 28 below its inner top.
    await expect(titleBox.top - headerBox.top).toBe(28)
    // The close button is level with the title, not floating in the corner.
    await expect(closeBox.top + closeBox.height / 2).toBeCloseTo(
      titleBox.top + titleBox.height / 2,
      1,
    )
    await expect(closeBox.height).toBe(44)
    // A bordered circle (FE-673) whose outer edge is the content's right
    // edge, as the description's is.
    const content = within(dialog)
      .getByText(phoneDescription)
      .getBoundingClientRect()
    await expect(closeBox.right - content.right).toBe(0)
    await expect(getComputedStyle(close).borderTopWidth).toBe('1px')
    await expect(panel.right - closeBox.right).toBeGreaterThan(0)
  },
}

/**
 * Footer buttons that do not fit one line (a phone 320 wide, a long label) wrap
 * rather than leave the left one outside the dialog: the main button on top,
 * the two 8 apart, both inside the panel.
 */
export const OpenButtonsWrapOnNarrowPhone: Story = {
  ...viewportOf('narrow phone', 320, 568),
  parameters: {
    ...viewportOf('narrow phone', 320, 568).parameters,
    ...overlayDocs,
  },
  args: {
    title: 'Delete your account',
    submitLabel: 'Delete my account',
    submitVariant: 'danger',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Delete account">
      <Text fontSize="sm" color="text.muted" lineHeight="tall">
        This cannot be undone.
      </Text>
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.ownerDocument.defaultView?.innerWidth).toBe(320)
    const { dialog } = await openFrame(canvasElement, 'Delete your account')
    const panel = dialog.getBoundingClientRect()
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const remove = within(dialog).getByRole('button', {
      name: 'Delete my account',
    })
    for (const button of [cancel, remove]) {
      const box = button.getBoundingClientRect()
      await expect(box.left).toBeGreaterThanOrEqual(panel.left)
      await expect(box.right).toBeLessThanOrEqual(panel.right)
      await expect(heightOf(button)).toBe(formSpace.controlHeight)
    }
    // They wrapped: the main button is above Cancel, 8 apart.
    await expect(gapBelow(remove, cancel)).toBe(formSpace.alternativesGap)
  },
}

/** Two buttons that fit stay on one line, 12 apart (the wrap is only for when they do not). */
export const OpenButtonsStayOnOneLine: Story = {
  parameters: overlayDocs,
  args: { title: 'Add contact phone number', submitLabel: 'Send code' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const { dialog } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    await expect(gapBeside(cancel, send)).toBe(formSpace.inlineGap)
    await expect(cancel.getBoundingClientRect().top).toBe(
      send.getBoundingClientRect().top,
    )
  },
}

/**
 * A viewport as short as a 1280 by 1024 window at 400% zoom (320 by 256), with
 * a title that wraps to two lines at 320 wide: the title block (84), the bar
 * (64) and a body of any use (92) are more than the 222 the window leaves, so
 * the dialog scrolls as a whole and the buttons stay reachable. Nothing is cut
 * off at the end of the scroll. A window that has the room keeps the title and
 * the bar fixed (`OpenShortWindowKeepsBars` and the stories after it).
 */
export const OpenShortViewportScrolls: Story = {
  ...viewportOf('reflow 320 by 256', 320, 256),
  parameters: {
    ...viewportOf('reflow 320 by 256', 320, 256).parameters,
    ...overlayDocs,
  },
  args: {
    title: 'Add contact phone number',
    description: phoneDescription,
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.ownerDocument.defaultView?.innerHeight).toBe(256)
    const { dialog, body } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    // The dialog is what scrolls: the body is not a scroller of its own
    // (squeezed between the bars it would have no height left).
    await expect(dialog.scrollHeight).toBeGreaterThan(dialog.clientHeight)
    await expect(body.scrollHeight).toBe(body.clientHeight)
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })

    dialog.scrollTop = dialog.scrollHeight
    await waitFor(() =>
      expect(dialog.scrollTop + dialog.clientHeight).toBeGreaterThanOrEqual(
        dialog.scrollHeight - 1,
      ),
    )
    // At the end, both buttons are inside the dialog, whole.
    const panel = dialog.getBoundingClientRect()
    for (const button of [send, cancel]) {
      const box = button.getBoundingClientRect()
      await expect(box.bottom).toBeLessThanOrEqual(panel.bottom)
      await expect(box.top).toBeGreaterThanOrEqual(panel.top)
    }
  },
}

/** A short landscape phone (667 by 375) still pins the bar: the body is what scrolls. */
export const OpenLandscapePhonePinsBar: Story = {
  ...viewportOf('landscape phone', 667, 375),
  parameters: {
    ...viewportOf('landscape phone', 667, 375).parameters,
    ...overlayDocs,
  },
  args: {
    title: 'Add contact phone number',
    description: phoneDescription,
    submitLabel: 'Send code',
  },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneForm}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.ownerDocument.defaultView?.innerHeight).toBe(375)
    const { dialog, body } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    // Everything is inside the dialog without scrolling it.
    await expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight)
    await expect(body.clientHeight).toBeGreaterThanOrEqual(128)
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    await expect(send.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      dialog.getBoundingClientRect().bottom,
    )
  },
}

/**
 * A description far longer than any shipped one (about 20 lines on a phone), to
 * pin what the frame does with it (FE-481 round 7). The description stays
 * pinned under the title while the dialog has room for the header with it, the
 * bar and a body of any use (the 24 under the header, one 48 field, the 20
 * above the bar); past that it is the first block of the scrolling body. Either
 * way no line of it is cut off, the main button is never pushed out of the
 * panel, and the title and the bar stay put. The app's `Dialog` draws it the
 * same way (`descriptionPin`).
 */
const longDescription =
  'We will text a 6 digit code to the number you give us, and nothing else. ' +
  'The code is valid for ten minutes and can be used once, so keep this page ' +
  'open until it arrives. Messages can take a minute or two on a busy network, ' +
  'and a number on a prepaid plan, a roaming plan or a work phone with a ' +
  'filter may need longer or not receive it at all. If the code has not ' +
  'arrived after two minutes, check that the number is right, then ask for ' +
  'another one. We never share the number with a worker or another customer ' +
  'before you accept a quote, and you can change it or remove it at any time ' +
  'from your account settings. A verified number lets workers know you are a ' +
  'real person, helps us reach you if a task changes, and is the only thing ' +
  'we use it for. If you would rather not give a number, you can close this ' +
  'window and carry on browsing tasks without sending a quote. Ask us if ' +
  'you are unsure which number to use.'

const longDescriptionArgs = {
  title: 'Add contact phone number',
  description: longDescription,
  submitLabel: 'Send code',
} as const

const phoneOnly = (
  <FormStack>
    <FormField label="Mobile number">
      <Input placeholder="+44 7700 900000" />
    </FormField>
  </FormStack>
)

/**
 * The frame of the dialog with the long description in a window `height` tall
 * and 390 wide: the panel inside the window, the bar's buttons whole inside the
 * panel, the title where it always is, and the description whole wherever it is
 * drawn. In the header it keeps its place; in the body it is the first block,
 * 8 under the title at the top of the scroll, 24 above the first field (or the
 * bar, with no body), and its last line scrolls into view with the bar still in
 * place. Returns whether the description is in the body.
 */
async function expectWholeFrame(
  canvasElement: HTMLElement,
  height: number,
  {
    hasBody,
    width = 390,
    endGapTolerance = 0,
  }: { hasBody: boolean; width?: number; endGapTolerance?: number },
) {
  const view = canvasElement.ownerDocument.defaultView as Window
  await expect(view.innerWidth).toBe(width)
  await expect(view.innerHeight).toBe(height)
  const { dialog, title, header, body, footer } = await openFrame(
    canvasElement,
    'Add contact phone number',
  )
  const bar = footer as HTMLElement
  const description = dialog.querySelector(
    '[data-part="description"]',
  ) as HTMLElement
  const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
  const send = within(dialog).getByRole('button', { name: 'Send code' })
  const first = hasBody ? fieldOf(dialog, 'Mobile number') : null
  const inBody = body.contains(description)
  const scrollBodyTo = async (top: number) => {
    body.scrollTop = top
    await waitFor(() =>
      expect(Math.abs(body.scrollTop - top)).toBeLessThan(1.5),
    )
  }
  await expect(dialog).toHaveAccessibleDescription(longDescription)

  // The panel is inside the window and both buttons are whole inside it.
  const panel = dialog.getBoundingClientRect()
  const barBox = bar.getBoundingClientRect()
  await expect(panel.top).toBeGreaterThanOrEqual(0)
  await expect(panel.bottom).toBeLessThanOrEqual(height)
  await expect(barBox.bottom).toBeLessThanOrEqual(panel.bottom)
  for (const button of [cancel, send]) {
    const box = button.getBoundingClientRect()
    await expect(box.top).toBeGreaterThanOrEqual(barBox.top)
    await expect(box.bottom).toBeLessThanOrEqual(barBox.bottom)
    await expect(heightOf(button)).toBe(formSpace.controlHeight)
  }
  // The body is what sits between the header and the bar, not behind either.
  await expect(body.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    barBox.top + 0.5,
  )
  await expect(body.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    header.getBoundingClientRect().bottom - 0.5,
  )

  // At the top of the scroll: the title 28 under the panel, the description 8
  // under it, the first field 24 under that.
  await scrollBodyTo(0)
  await expect(
    title.getBoundingClientRect().top - header.getBoundingClientRect().top,
  ).toBe(28)
  // The bar's edge line shows while the body has more under it, wherever the
  // description is.
  const scrolls = body.scrollHeight > body.clientHeight + 1
  if (scrolls) {
    await waitFor(() =>
      expect(getComputedStyle(bar).boxShadow).not.toBe('none'),
    )
  }
  await expect(gapBelow(title, description)).toBe(formSpace.titleToSubtitle)
  if (first) {
    await expect(gapBelow(description, first)).toBe(formSpace.headerToBody)
  }

  // Whole: pinned, it is inside the header; in the body, its last line scrolls
  // into view.
  await expect(header.contains(description)).toBe(!inBody)
  if (inBody) {
    const shortOf =
      description.getBoundingClientRect().bottom -
      body.getBoundingClientRect().bottom
    await scrollBodyTo(Math.max(0, body.scrollTop + shortOf))
    await expect(
      description.getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(body.getBoundingClientRect().bottom + 0.5)
  } else {
    await expect(
      description.getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(header.getBoundingClientRect().bottom + 0.5)
  }

  // At the end of the scroll: the last field is 20 above the buttons; with no
  // body the description is 24 above them.
  const barTop = bar.getBoundingClientRect().top
  await scrollBodyTo(body.scrollHeight - body.clientHeight)
  // `endGapTolerance` is for a description whose height is not a whole number
  // of pixels (318.5 at 568 wide): `scrollHeight` is an integer, so the scroll
  // stops up to half a pixel short of the end. The layout's gap is the token.
  await expect(
    Math.abs(
      gapBelow(first ?? description, cancel) -
        (hasBody ? formSpace.bodyToAction : formSpace.headerToBody),
    ),
  ).toBeLessThanOrEqual(endGapTolerance)
  // The bar did not move while the body scrolled, and its edge line is gone at
  // the end.
  await expect(bar.getBoundingClientRect().top).toBe(barTop)
  if (scrolls) {
    await waitFor(() => expect(getComputedStyle(bar).boxShadow).toBe('none'))
  }
  return { inBody }
}

/** Opens the long-description dialog; the `hasBody` ones hold one field. */
const longDescriptionStory = (
  height: number,
  { hasBody = true, width = 390 }: { hasBody?: boolean; width?: number } = {},
) =>
  ({
    ...viewportOf(`phone ${width} by ${height}`, width, height),
    parameters: {
      ...viewportOf(`phone ${width} by ${height}`, width, height).parameters,
      ...overlayDocs,
    },
    args: longDescriptionArgs,
    render: (args) => (
      <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
        {hasBody ? phoneOnly : null}
      </ModalDemo>
    ),
  }) satisfies Story

/** 844 tall: the dialog has room for the description under the title, so it stays there. */
export const OpenLongDescriptionPinned: Story = {
  ...longDescriptionStory(844),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 844, {
      hasBody: true,
    })
    await expect(inBody).toBe(false)
  },
}

/** 700 tall: not enough for the header with it, the bar and a field, so it moves into the body. */
export const OpenLongDescriptionInBody700: Story = {
  ...longDescriptionStory(700),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 700, {
      hasBody: true,
    })
    await expect(inBody).toBe(true)
  },
}

/** 560 tall: the body is a window onto the description and the field. */
export const OpenLongDescriptionInBody560: Story = {
  ...longDescriptionStory(560),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 560, {
      hasBody: true,
    })
    await expect(inBody).toBe(true)
  },
}

/** 420 tall (a phone on its side with the browser bars up). */
export const OpenLongDescriptionInBody420: Story = {
  ...longDescriptionStory(420),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 420, {
      hasBody: true,
    })
    await expect(inBody).toBe(true)
  },
}

/** 345 tall: the description is in the body and the title and the bar stay put (the whole dialog scrolls only under about 246 at 390 wide). */
export const OpenLongDescriptionInBody345: Story = {
  ...longDescriptionStory(345),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 345, {
      hasBody: true,
    })
    await expect(inBody).toBe(true)
  },
}

/** A long sentence and no body (a confirm): it scrolls on its own between the title and the buttons, 24 above them. */
export const OpenLongDescriptionOnlyInBody: Story = {
  ...longDescriptionStory(420, { hasBody: false }),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectWholeFrame(canvasElement, 420, {
      hasBody: false,
    })
    await expect(inBody).toBe(true)
  },
}

/**
 * The windows the whole dialog used to scroll in (340 tall and under) when they
 * have the room for the title block, the bar and a 92 body (FE-481 round 8,
 * R8-web-short): the title and the bar stay fixed and only the body scrolls,
 * the same frame as the app's `Dialog` (body 146 at 390 by 300, 186 at 340, 106
 * at 260, 166 at 568 by 320, 102 at 320 by 256). `expectWholeFrame` checks the
 * bar is inside the panel and the title where it always is; this adds that the
 * dialog itself does not scroll, and the body's height: the window less the 16
 * inset each side, the 2 border, the title block (56) and the bar (64).
 */
async function expectBarsKept(
  canvasElement: HTMLElement,
  height: number,
  {
    width = 390,
    titleBlock = 56,
    endGapTolerance = 0,
  }: { width?: number; titleBlock?: number; endGapTolerance?: number } = {},
) {
  const { inBody } = await expectWholeFrame(canvasElement, height, {
    hasBody: true,
    width,
    endGapTolerance,
  })
  const { dialog, body, header } = await openFrame(
    canvasElement,
    'Add contact phone number',
  )
  await expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight)
  await expect(dialog.scrollTop).toBe(0)
  await expect(getComputedStyle(dialog).overflowY).toBe('hidden')
  await expect(header.getBoundingClientRect().height).toBe(titleBlock)
  await expect(body.clientHeight).toBe(height - 32 - 2 - titleBlock - 64)
  await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
  return { inBody }
}

/** 390 by 300 (a phone on its side with the browser bars up): the whole dialog does not scroll, the body is 146. */
export const OpenShortWindowKeepsBars: Story = {
  ...longDescriptionStory(300),
  play: async ({ canvasElement }) => {
    const { inBody } = await expectBarsKept(canvasElement, 300)
    await expect(inBody).toBe(true)
  },
}

/** 390 by 340, the old line: it is the same as at 345, the title and the bar fixed (body 186). */
export const OpenShortWindowKeepsBars340: Story = {
  ...longDescriptionStory(340),
  play: async ({ canvasElement }) => {
    await expectBarsKept(canvasElement, 340)
  },
}

/** 390 by 260, as short as the bars and a 92 body allow short of 246: body 106. */
export const OpenShortWindowKeepsBars260: Story = {
  ...longDescriptionStory(260),
  play: async ({ canvasElement }) => {
    await expectBarsKept(canvasElement, 260)
  },
}

/** A phone on its side, 568 by 320: the body is 166 under the 56 title block. */
export const OpenShortWindowKeepsBarsLandscape: Story = {
  ...longDescriptionStory(320, { width: 568 }),
  play: async ({ canvasElement }) => {
    await expectBarsKept(canvasElement, 320, {
      width: 568,
      endGapTolerance: 0.5,
    })
  },
}

/** The 400% zoom window of 320 by 256 with a title that fits one line: the bars are kept (body 102). */
export const OpenShortViewportKeepsBars: Story = {
  ...viewportOf('reflow 320 by 256', 320, 256),
  parameters: {
    ...viewportOf('reflow 320 by 256', 320, 256).parameters,
    ...overlayDocs,
  },
  args: { ...longDescriptionArgs, title: 'Add phone' },
  render: (args) => (
    <ModalDemo {...args} initialOpen triggerLabel="Verify phone number">
      {phoneOnly}
    </ModalDemo>
  ),
  play: async ({ canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window
    await expect(view.innerWidth).toBe(320)
    await expect(view.innerHeight).toBe(256)
    const { dialog, body, header, footer } = await openFrame(
      canvasElement,
      'Add phone',
    )
    await expect(dialog.scrollHeight).toBeLessThanOrEqual(dialog.clientHeight)
    await expect(header.getBoundingClientRect().height).toBe(56)
    await expect(body.clientHeight).toBe(256 - 32 - 2 - 56 - 64)
    await expect(
      (footer as HTMLElement).getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom)
  },
}

/**
 * One line short of room: 390 by 245 is 1 less than the title block (56), the
 * bar (64), a 92 body, the 32 inset and the 2 border (246), so the whole dialog
 * scrolls as a whole and the buttons are reachable at the end; 246 keeps the
 * bars (the next story).
 */
export const OpenWholeScrollBelowRoomForBody: Story = {
  ...longDescriptionStory(245),
  play: async ({ canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window
    await expect(view.innerHeight).toBe(245)
    const { dialog, body } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    await expect(dialog.scrollHeight).toBeGreaterThan(dialog.clientHeight)
    await expect(body.scrollHeight).toBe(body.clientHeight)
    const send = within(dialog).getByRole('button', { name: 'Send code' })
    dialog.scrollTop = dialog.scrollHeight
    await waitFor(() =>
      expect(dialog.scrollTop + dialog.clientHeight).toBeGreaterThanOrEqual(
        dialog.scrollHeight - 1,
      ),
    )
    const panel = dialog.getBoundingClientRect()
    const box = send.getBoundingClientRect()
    await expect(box.bottom).toBeLessThanOrEqual(panel.bottom)
    await expect(box.top).toBeGreaterThanOrEqual(panel.top)
  },
}

/** 390 by 246: exactly the room for the title block, the bar and a 92 body, so the bars are kept. */
export const OpenShortWindowKeepsBars246: Story = {
  ...longDescriptionStory(246),
  play: async ({ canvasElement }) => {
    await expectBarsKept(canvasElement, 246)
  },
}

/**
 * A window that shrinks across the line while the dialog is open (FE-481 round
 * 8, R8-web-resizeframe): the pin is chosen in the resize event, before the next
 * frame is drawn, so no frame shows the pinned layout in the smaller panel with
 * the bar outside it. The window cannot be resized from a story, so the
 * positioner (the window's height) is given the smaller height and the window's
 * resize event is dispatched. Nothing is awaited after it: a measurement that
 * waited for the ResizeObserver and a render would have left a frame in between.
 */
export const OpenLongDescriptionShrinkBeforeNextFrame: Story = {
  ...longDescriptionStory(844),
  play: async ({ canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window
    const { dialog, body, footer } = await openFrame(
      canvasElement,
      'Add contact phone number',
    )
    const positioner = dialog.closest('[data-part="positioner"]') as HTMLElement
    const description = () =>
      dialog.querySelector('[data-part="description"]') as HTMLElement
    const barInside = () =>
      (footer as HTMLElement).getBoundingClientRect().bottom <=
      dialog.getBoundingClientRect().bottom + 0.5
    // 844 tall: pinned under the title, the bar inside the panel.
    await expect(body.contains(description())).toBe(false)
    await expect(barInside()).toBe(true)

    // Shrink to 560 tall: the description is in the body and the bar inside the
    // panel as soon as the event has been handled.
    positioner.style.height = '560px'
    view.dispatchEvent(new Event('resize'))
    await expect(body.contains(description())).toBe(true)
    await expect(barInside()).toBe(true)
    await expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      560 - 16 + 0.5,
    )

    // And back up: pinned again in the same pass.
    positioner.style.height = ''
    view.dispatchEvent(new Event('resize'))
    await expect(body.contains(description())).toBe(false)
    await expect(barInside()).toBe(true)
  },
}

const REFUSAL = 'We couldn’t cancel this task. Try again.'

/** An action the API refuses a moment after it was asked. */
function refusedAction() {
  const sayError = errorSayer()
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      sayError(REFUSAL)
      resolve()
    }, 200)
  })
}

/** A confirm whose action is refused, built as the app's confirm dialogs are. */
function RefusedDialog({
  open,
  onOpenChange,
  customFooter,
  onRefused,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  customFooter: boolean
  onRefused?: () => void
}) {
  const failure = useDialogError(open)
  const act = () => void failure.run(refusedAction).then(onRefused)

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel this task?"
      size="sm"
      error={failure.error}
      {...(customFooter
        ? {
            footer: (
              <ModalActions>
                <ModalButton variant="danger" onClick={act}>
                  Cancel task
                </ModalButton>
              </ModalActions>
            ),
          }
        : {
            submitLabel: 'Cancel task',
            submitVariant: 'danger',
            onSubmit: act,
          })}
    />
  )
}

/**
 * `removeAfter` takes the dialog off the page once the reason is in it, as a
 * data refresh can.
 */
function RefusedDemo({
  customFooter = false,
  removeAfter = false,
}: {
  customFooter?: boolean
  removeAfter?: boolean
}) {
  const [open, setOpen] = useState(true)
  const [removed, setRemoved] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)}>Ask again</Button>
      {removed ? null : (
        <RefusedDialog
          open={open}
          onOpenChange={setOpen}
          customFooter={customFooter}
          onRefused={
            removeAfter
              ? () => setTimeout(() => setRemoved(true), 200)
              : undefined
          }
        />
      )}
      <AppToastHost />
    </>
  )
}

const toasts = (canvasElement: HTMLElement) =>
  canvasElement.ownerDocument.querySelectorAll(
    '[data-scope="toast"][data-part="root"]',
  )

async function refusedDialog(canvasElement: HTMLElement) {
  appToaster.remove()
  await waitFor(() => expect(toasts(canvasElement)).toHaveLength(0))
  const { dialog } = await openFrame(canvasElement, 'Cancel this task?')
  const confirm = within(dialog).getByRole('button', { name: 'Cancel task' })
  return { dialog, confirm }
}

/** The reason sits above the buttons, said once: no pop-up as well. */
async function expectReasonAbove(
  canvasElement: HTMLElement,
  dialog: HTMLElement,
  confirm: HTMLElement,
) {
  const alert = await within(dialog).findByRole('alert')
  await expect(alert).toHaveTextContent(REFUSAL)
  await expect(within(dialog).getAllByRole('alert')).toHaveLength(1)
  await expect(alert.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    confirm.getBoundingClientRect().top,
  )
  await expect(toasts(canvasElement)).toHaveLength(0)
}

/** A refused action says why in the dialog; trying again and reopening clear it. */
export const ActionRefused: Story = {
  parameters: overlayDocs,
  render: () => <RefusedDemo />,
  play: async ({ canvasElement }) => {
    const { dialog, confirm } = await refusedDialog(canvasElement)
    await userEvent.click(confirm)
    await expectReasonAbove(canvasElement, dialog, confirm)
    await expect(confirm).toHaveFocus()

    // Tried again: the old reason goes while the new try runs.
    await userEvent.click(confirm)
    await expect(within(dialog).queryByRole('alert')).toBeNull()
    await expectReasonAbove(canvasElement, dialog, confirm)

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    )
    const page = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
    await userEvent.click(page.getByRole('button', { name: 'Ask again' }))
    const reopened = await openFrame(canvasElement, 'Cancel this task?')
    await expect(within(reopened.dialog).queryByRole('alert')).toBeNull()
  },
}

/** A custom footer: the reason is above its buttons too. */
export const ActionRefusedCustomFooter: Story = {
  parameters: overlayDocs,
  render: () => <RefusedDemo customFooter />,
  play: async ({ canvasElement }) => {
    const { dialog, confirm } = await refusedDialog(canvasElement)
    await userEvent.click(confirm)
    await expectReasonAbove(canvasElement, dialog, confirm)
  },
}

/** Closed before the answer came: the reason is a pop-up, so it is not lost. */
export const ActionRefusedAfterClosing: Story = {
  parameters: overlayDocs,
  render: () => <RefusedDemo />,
  play: async ({ canvasElement }) => {
    const { dialog, confirm } = await refusedDialog(canvasElement)
    await userEvent.click(confirm)
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(toasts(canvasElement)).toHaveLength(1))
    await expect(toasts(canvasElement)[0]).toHaveTextContent(REFUSAL)
  },
}

/** Taken off the page while showing the reason: a pop-up carries it on. */
export const ActionRefusedThenRemoved: Story = {
  parameters: overlayDocs,
  render: () => <RefusedDemo removeAfter />,
  play: async ({ canvasElement }) => {
    const { dialog, confirm } = await refusedDialog(canvasElement)
    await userEvent.click(confirm)
    await expectReasonAbove(canvasElement, dialog, confirm)
    await waitFor(() => expect(toasts(canvasElement)).toHaveLength(1))
    await expect(toasts(canvasElement)[0]).toHaveTextContent(REFUSAL)
  },
}
