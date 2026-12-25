import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { AppToastHost, appToaster } from '@/utils/appToast'

import { withTaskDetailStory } from '../../helpers/taskDetailStoryDecorator'
import { storyInvoiceOrder } from '../../helpers/taskDetailStoryFixtures'
import {
  DisputeInvoiceDialog,
  MarkInvoicePaidDialog,
  SendInvoiceDialog,
} from './InvoiceDialogs'

const meta = {
  title: 'Task detail/Invoice/InvoiceDialogs',
  component: SendInvoiceDialog,
  parameters: { layout: 'padded' },
  args: { open: true, onOpenChange: fn() },
} satisfies Meta<typeof SendInvoiceDialog>

export default meta
type Story = StoryObj<typeof meta>

/** The dialogs portal to the page, outside the story canvas. */
const page = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body)

const openDialog = async (canvasElement: HTMLElement, name: string) =>
  within(await page(canvasElement).findByRole('dialog', { name }))

/** A total left empty: Send takes the worker to it. */
export const SendFocusesTheWrongField: Story = {
  decorators: [
    withTaskDetailStory({
      viewer: 'worker',
      order: storyInvoiceOrder('worker', 'none'),
    }),
  ],
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement, 'Send invoice')
    const total = dialog.getByLabelText(/Total/)
    await userEvent.clear(total)
    await userEvent.click(dialog.getByRole('button', { name: 'Send invoice' }))
    await waitFor(() => expect(total).toHaveFocus())
  },
}

/** A dispute with no reason: the button takes the customer to the reason. */
export const DisputeFocusesTheReason: Story = {
  decorators: [
    withTaskDetailStory({
      viewer: 'owner',
      order: storyInvoiceOrder('owner', 'sent'),
    }),
  ],
  render: (args) => <DisputeInvoiceDialog {...args} />,
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement, 'Dispute this invoice?')
    await userEvent.click(
      dialog.getByRole('button', { name: 'Dispute invoice' }),
    )
    await waitFor(() =>
      expect(dialog.getByLabelText(/What is wrong/)).toHaveFocus(),
    )
  },
}

/** Refused: said in the dialog, with no pop-up as well. */
export const MarkPaidRefused: Story = {
  decorators: [
    withTaskDetailStory({
      viewer: 'worker',
      order: storyInvoiceOrder('worker', 'sent'),
      responses: {
        MarkOrderInvoicePaid: {
          kind: 'graphqlError',
          code: 'TASK_SUSPENDED',
        },
      },
    }),
  ],
  render: (args) => (
    <>
      <MarkInvoicePaidDialog {...args} />
      <AppToastHost />
    </>
  ),
  play: async ({ canvasElement }) => {
    appToaster.remove()
    const dialog = await openDialog(canvasElement, 'Mark this invoice as paid?')
    await userEvent.click(dialog.getByRole('button', { name: 'Mark as paid' }))
    const reason = 'This task is suspended, so it can’t be changed.'
    await expect(await dialog.findByRole('alert')).toHaveTextContent(reason)
    await expect(page(canvasElement).getAllByText(reason)).toHaveLength(1)
  },
}
