import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { withSession } from '@/app/(auth)/helpers/authStoryDecorator'
import {
  storyMembership,
  storyWorker,
  storyWorkerMe,
} from '@/app/(auth)/helpers/authStoryFixtures'
import { storyImage } from '@/app/(stepflow)/stepflowStoryHelpers'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { TaskPaymentMethod, WorkerPrimaryCategory } from '@codegen/schema'

import { ProfileWorkerForm } from './ProfileWorkerForm'

const freeWorker: Decorator = withSession({
  me: storyWorkerMe(),
  responses: {
    UpdateWorkerProfile: {
      kind: 'graphqlError',
      code: 'INTERNAL_SERVER_ERROR',
      message: 'TAGLINE_TOO_LONG',
    },
  },
})

const meta = {
  title: 'Dashboard/Profile/ProfileWorkerForm',
  component: ProfileWorkerForm,
  parameters: { layout: 'padded' },
  // A free worker whose every save the API refuses with a plain
  // `TAGLINE_TOO_LONG` (see ServerError), unless a story brings its own
  // session (`parameters.session`): the outer decorator's session would win.
  decorators: [
    (Story, context) =>
      ((context.parameters.session as Decorator | undefined) ?? freeWorker)(
        Story,
        context,
      ),
  ],
} satisfies Meta<typeof ProfileWorkerForm>

export default meta
type Story = StoryObj<typeof meta>

/** A finished worker's details, Save disabled until something changes. */
export const Published: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByLabelText('Legal name')).toHaveValue(
      'Sam Carter',
    )
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeEnabled()
  },
}

/** A required field cleared: Save shows the validation error instead of sending. */
export const ValidationError: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.clear(await canvas.findByLabelText('Legal name'))
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByText(/Enter your legal name/)).toBeVisible()
  },
}

/** A saved profile the form can no longer keep, opened and changed elsewhere. */
function savedWith(worker: Parameters<typeof storyWorker>[0]): Story {
  return {
    parameters: {
      session: withSession({
        me: storyWorkerMe({ worker: storyWorker(worker) }),
      }),
    },
  }
}

async function changeAndSave(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await userEvent.type(await canvas.findByLabelText('Legal name'), ' Jr')
  await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
  return canvas
}

/** Only the bio is wrong, far above Save: the focus goes to it, so it is seen. */
export const SaveGoesToTheWrongField: Story = {
  ...savedWith({
    bio: 'I put up shelves and mend taps in Watford. '.repeat(8),
  }),
  play: async ({ canvasElement }) => {
    const canvas = await changeAndSave(canvasElement)
    await canvas.findByText('Keep your bio under 300 characters.')
    await waitFor(() =>
      expect(canvas.getByRole('textbox', { name: /bio/i })).toHaveFocus(),
    )
  },
}

/**
 * An old link can't be kept: the focus goes to the photos as a whole. Their
 * first button takes a good photo away, so a second Enter must not press it.
 */
export const SaveGoesToTheWrongLink: Story = {
  ...savedWith({
    portfolioUrls: [
      storyImage('teal', 120),
      'http://kitchens.example.invalid/before.jpg',
    ],
  }),
  play: async ({ canvasElement }) => {
    const canvas = await changeAndSave(canvasElement)
    await canvas.findByText(/portfolio entries can’t be saved/)
    const photos = canvas.getByRole('group', { name: 'Photos of your work' })
    await waitFor(() => expect(photos).toHaveFocus())
    await expect(photos).toHaveAccessibleDescription(
      expect.stringContaining('portfolio entries can’t be saved'),
    )
    await userEvent.keyboard('{Enter}')
    await expect(
      canvas.getByRole('button', { name: 'Remove photo 1' }),
    ).toBeVisible()
  },
}

/** The API refuses a field (a plain `TAGLINE_TOO_LONG`): its copy, not a generic error. */
export const ServerError: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(await canvas.findByLabelText('Legal name'), ' Jr')
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Keep your headline under 80 characters.',
    )
  },
}

/** zh-HK: the form's own labels and errors are translated. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/profile' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.clear(await canvas.findByLabelText('法定姓名'))
    await userEvent.click(canvas.getByRole('button', { name: '儲存' }))
    await expect(
      await canvas.findByText('請輸入應顯示在工作者個人檔案上的法定姓名。'),
    ).toBeVisible()
  },
}

/** The Title field (BE-130): its select, by its label. */
async function titleSelect(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  return (await canvas.findByRole('combobox', {
    name: /Title/,
  })) as HTMLSelectElement
}

/** Free plan: Title is locked, with the Pro badge and a way to Pricing. */
export const TitleLockedOnFree: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const select = await titleSelect(canvasElement)
    await expect(select).toBeDisabled()
    await expect(select).toHaveValue('')
    await expect(
      canvas.getByText('Pick a title with Slashie Pro.'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'See plans' }),
    ).toHaveAttribute('href', '/pricing')
    // The badge names the plan: Slashie Pro (FE-578).
    await expect(canvas.getByText('Pro')).toBeVisible()
  },
}

/** Slashie Pro ended: the title they picked shows, locked, and why it's hidden. */
export const TitleKeptAfterLapse: Story = {
  parameters: {
    session: withSession({
      me: storyWorkerMe({
        membership: storyMembership('canceled'),
        worker: storyWorker({ titleChoice: WorkerPrimaryCategory.Plumbing }),
      }),
    }),
  },
  play: async ({ canvasElement }) => {
    const select = await titleSelect(canvasElement)
    await expect(select).toBeDisabled()
    await expect(select).toHaveValue('plumbing')
    await expect(
      within(canvasElement).getByText(/Hidden while you’re not on Slashie Pro/),
    ).toBeVisible()
  },
}

/** On Slashie Pro: pick a trade's title; Save turns on for it alone. */
export const TitlePickOnUnlimited: Story = {
  parameters: {
    session: withSession({
      me: storyWorkerMe({ membership: storyMembership('active') }),
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const select = await titleSelect(canvasElement)
    await expect(select).toBeEnabled()
    // Worker (no title), then the 12 trades by their noun.
    await expect(select.options).toHaveLength(13)
    await expect(select.options[0]).toHaveTextContent('Worker (no title)')
    await expect(canvas.queryByRole('link', { name: 'See plans' })).toBeNull()
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled()
    await userEvent.selectOptions(select, 'Plumber')
    await expect(select).toHaveValue('plumbing')
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeEnabled()
  },
}

/**
 * Only the title changed and it doesn't save: its own message. The profile
 * isn't sent (its save is refused in this file, and that error doesn't show).
 */
export const TitleSaveFails: Story = {
  parameters: {
    session: withSession({
      me: storyWorkerMe({ membership: storyMembership('active') }),
      responses: {
        UpdateWorkerProfile: {
          kind: 'graphqlError',
          code: 'INTERNAL_SERVER_ERROR',
          message: 'TAGLINE_TOO_LONG',
        },
        SetWorkerTitle: {
          kind: 'graphqlError',
          code: 'INTERNAL_SERVER_ERROR',
          message: 'PRO_REQUIRED',
        },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.selectOptions(await titleSelect(canvasElement), 'Carpenter')
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t save your title. Try again.',
    )
  },
}

/**
 * How you prefer to be paid (BE-155): nothing saved yet, so nothing is
 * ticked; ticking one turns Save on for it alone. Each new invoice starts
 * with these, and no bank details are stored.
 */
export const PaymentMethods: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = await canvas.findByRole('group', {
      name: 'How you prefer to be paid',
    })
    const boxes = within(group).getAllByRole('checkbox')
    await expect(boxes.map((box) => box.textContent)).toEqual([
      'Cash',
      'Bank transfer',
      'Pay by card',
    ])
    for (const box of boxes) await expect(box).not.toBeChecked()
    await expect(
      canvas.getByText(
        'Each new invoice starts with these. You can change them on any invoice. Slashie stores no bank details.',
      ),
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled()
    await userEvent.click(boxes[1])
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeEnabled()
  },
}

/** The saved methods are ticked when the form opens. */
export const PaymentMethodsSaved: Story = {
  parameters: {
    session: withSession({
      me: storyWorkerMe({
        worker: storyWorker({
          preferredPaymentMethods: [
            TaskPaymentMethod.Cash,
            TaskPaymentMethod.BankTransfer,
          ],
        }),
      }),
    }),
  },
  play: async ({ canvasElement }) => {
    const group = await within(canvasElement).findByRole('group', {
      name: 'How you prefer to be paid',
    })
    const [cash, bank, card] = within(group).getAllByRole('checkbox')
    await expect(cash).toBeChecked()
    await expect(bank).toBeChecked()
    await expect(card).not.toBeChecked()
  },
}

/** Only the payment methods changed and they don't save: their own message. */
export const PaymentMethodsSaveFails: Story = {
  parameters: {
    session: withSession({
      me: storyWorkerMe(),
      responses: {
        SetWorkerPaymentMethods: {
          kind: 'graphqlError',
          code: 'INTERNAL_SERVER_ERROR',
          message: 'FORBIDDEN',
        },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = await canvas.findByRole('group', {
      name: 'How you prefer to be paid',
    })
    await userEvent.click(within(group).getAllByRole('checkbox')[0])
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t save how you prefer to be paid. Try again.',
    )
  },
}
