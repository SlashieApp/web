import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type { ReactNode } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'
import { QuoteRow } from './QuoteRow'

/** A small inline avatar, so the story never loads an image over the network. */
const PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#7aa17a"/><circle cx="40" cy="32" r="14" fill="#fff"/><rect x="16" y="52" width="48" height="28" rx="14" fill="#fff"/></svg>',
)}`

/** One quote as a card (Home's look): who, when, price, message and the owner's actions. */
const meta = {
  title: 'Task detail/Quotes/QuoteRow',
  component: QuoteRow,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  args: {
    name: 'Jordan Lee',
    avatarLabel: 'JL',
    priceLabel: '£85',
    message: 'I can do this Saturday morning with my own tools.',
    availabilityLabel: 'Sat 14 Jun, 09:00',
    respondedLabel: 'Responded 2 hours ago',
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '640px' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof QuoteRow>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The card on a phone's task page: the page's edges and the quotes' grey panel
 * take 66 of the window.
 */
const onPhone = (windowWidth: number) => ({
  ...viewportAt(windowWidth, 844),
  decorators: [
    (Story: () => ReactNode) => (
      <div style={{ width: `${windowWidth - 66}px` }}>
        <Story />
      </div>
    ),
  ],
})

/** Read-only row with the worker's initials, price, times and message. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Jordan Lee')
    await canvas.findByText('£85')
    expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull()
  },
}

/**
 * The worker's account is suspended (BE-108): "Account suspended", and
 * Accept stays off.
 */
export const AccountSuspended: Story = {
  args: {
    onAccept: fn(),
    accountSuspended: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Account suspended')
    await expect(canvas.getByRole('button', { name: 'Accept' })).toBeDisabled()
  },
}

/** Owner with a pending quote: Message and Accept, and nothing else to answer with. */
export const OwnerActions: Story = {
  args: {
    onAccept: fn(),
    messageHref: '/messages',
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Message' })
    expect(canvas.queryByRole('button', { name: 'Decline' })).toBeNull()
    await userEvent.click(await canvas.findByRole('button', { name: 'Accept' }))
    await expect(args.onAccept).toHaveBeenCalledOnce()
  },
}

/** The cheapest recent quote among several: a "Best match" badge. */
export const BestMatch: Story = {
  args: { isBestMatch: true, onAccept: fn() },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Best match')
  },
}

/** Verified worker: the tick beside the name (FE-655). */
export const Verified: Story = {
  args: { showVerified: true },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByLabelText('Verified')
  },
}

/** Not verified: no tick beside the name (FE-655). */
export const NotVerified: Story = {
  args: { showVerified: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Jordan Lee')
    await expect(canvas.queryByRole('img', { name: 'Verified' })).toBeNull()
  },
}

/** Verified, in Traditional Chinese on a phone (FE-655). */
export const VerifiedZhPhone: Story = {
  args: { showVerified: true },
  globals: { viewport: { value: 'mobile1' } },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/task-1' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('img', { name: '已驗證' }),
    ).toBeVisible()
  },
}

/** The worker's photo instead of initials. */
export const WithPhoto: Story = {
  args: { avatarUrl: PHOTO },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('img', { name: 'Jordan Lee avatar' })
  },
}

/** A photo that fails to load falls back to the initials. */
export const BrokenPhoto: Story = {
  args: { avatarUrl: '/this-photo-does-not-exist.png' },
  play: async ({ canvasElement }) => {
    // The 404 has to come back before the initials replace the image.
    await within(canvasElement).findByText('JL', {}, { timeout: 5000 })
  },
}

/** Name and photo link to the worker's profile. */
export const ProfileLink: Story = {
  args: { workerProfileHref: '/workers/worker-detail-1' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('link', { name: 'Jordan Lee' })
    await canvas.findByRole('link', { name: 'View profile for Jordan Lee' })
  },
}

/** Accepted: the badge replaces the actions. */
export const Accepted: Story = {
  args: { status: 'accepted' },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Accepted')
  },
}

/** Over without being accepted, for any reason: one neutral "Closed". */
export const Closed: Story = {
  args: { status: 'closed' },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Closed')
  },
}

/**
 * Another worker's quote, as anyone but the owner sees it (FE-370): "Worker",
 * a plain placeholder avatar, the price, times and message, and no photo,
 * profile link or verified mark even when they are passed in.
 */
export const Anonymous: Story = {
  args: {
    name: 'Worker',
    anonymous: true,
    avatarUrl: PHOTO,
    workerProfileHref: '/workers/worker-detail-1',
    showVerified: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Worker')
    await canvas.findByText('£85')
    await canvas.findByText('I can do this Saturday morning with my own tools.')
    await canvas.findByText('Sat 14 Jun, 09:00 · Responded 2 hours ago')
    expect(canvas.queryByRole('link')).toBeNull()
    expect(canvas.queryByRole('img')).toBeNull()
    expect(canvas.queryByLabelText('Verified')).toBeNull()
    expect(canvas.queryByText('JL')).toBeNull()
  },
}

/** Phone width, another worker's quote: the placeholder beside "Worker". */
export const AnonymousPhone: Story = {
  args: { name: 'Worker', anonymous: true },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Worker')
  },
}

/** Should a quote come back without a price: the column is left out, no placeholder. */
export const NoPrice: Story = {
  args: { priceLabel: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Jordan Lee')
    expect(canvas.queryByText('£85')).toBeNull()
    expect(canvas.queryByText('—')).toBeNull()
  },
}

/** No message and no times: just the name, price and any actions. */
export const NoMessage: Story = {
  args: {
    message: null,
    availabilityLabel: null,
    respondedLabel: null,
    onAccept: fn(),
  },
}

/** A long message is cut after two lines. */
export const LongMessage: Story = {
  args: {
    message:
      'I have fitted dozens of shelves in plasterboard and brick walls, so I will bring the right fixings and a stud finder, check for pipes and cables first, and tidy up after. Happy to start any weekday after 5pm or on Saturday morning, and I can send photos of similar jobs if that helps.',
  },
}

const LONG_NAME =
  'Alexandria Montgomery-Featherstonehaugh & Sons Handyman Services'
const longName = {
  name: LONG_NAME,
  avatarLabel: 'AM',
  showVerified: true,
  isBestMatch: true,
}

/** The card's parts, once it is drawn, and nothing in it wider than the card. */
async function partsOf(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement)
  const nameBox = (await canvas.findByText(name)).getBoundingClientRect()
  const card = canvasElement.querySelector<HTMLElement>('[data-quote-card]')
  await expect(card).not.toBeNull()
  await expect(card?.scrollWidth).toBe(card?.clientWidth)
  return {
    name: nameBox,
    times: canvas.getByText(/Sat 14 Jun/).getBoundingClientRect(),
    price: canvas.getByText('£85').getBoundingClientRect(),
    message: canvas.getByText(/I can do this/),
  }
}

/**
 * A very long name takes two lines beside the price, then ends with an
 * ellipsis. The price stays at the right, level with the first line.
 */
export const LongName: Story = {
  ...onPhone(390),
  args: longName,
  play: async ({ canvasElement }) => {
    const { name, price } = await partsOf(canvasElement, LONG_NAME)
    await expect(name.height).toBe(40)
    await expect(Math.abs(price.top - name.top)).toBeLessThan(1)
    await expect(price.left).toBeGreaterThan(name.right)
  },
}

/**
 * The smallest phone: the price goes on its own line under the name and the
 * times, so the name has the whole column for its two lines.
 */
export const LongNameSmallPhone: Story = {
  ...onPhone(320),
  args: longName,
  play: async ({ canvasElement }) => {
    const { name, times, price } = await partsOf(canvasElement, LONG_NAME)
    await expect(name.height).toBe(40)
    await expect(price.left).toBe(name.left)
    await expect(price.top).toBeGreaterThanOrEqual(times.bottom)
  },
}

/** Accept in progress: the button is busy and shows its spinner. */
export const AcceptLoading: Story = {
  args: { onAccept: fn(), acceptLoading: true },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('button[data-loading]'),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

/**
 * Drawn like Home's quote cards: white, a 1px hairline, 12px corners, the rest
 * elevation, 12px in; the name 15px and the price 18px semibold.
 */
export const AsCard: Story = {
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-quote-card]')
    await expect(card).not.toBeNull()
    const cs = getComputedStyle(card as HTMLElement)
    await expect(cs.borderTopWidth).toBe('1px')
    await expect(cs.borderTopLeftRadius).toBe('12px')
    await expect(cs.paddingTop).toBe('12px')
    // A card is flat at rest (FE-673): the hairline alone holds it.
    await expect(cs.boxShadow).toBe('none')
    const name = within(canvasElement).getByText('Jordan Lee')
    await expect(getComputedStyle(name).fontSize).toBe('15px')
    const price = within(canvasElement).getByText('£85')
    await expect(getComputedStyle(price).fontSize).toBe('18px')
    await expect(getComputedStyle(price).fontWeight).toBe('600')
  },
}

/**
 * The smallest phone: the price is on its own line under the times, and the
 * message starts at the card's edge, so its two lines say more.
 */
export const Phone: Story = {
  ...onPhone(320),
  args: { onAccept: fn(), showVerified: true },
  play: async ({ canvasElement }) => {
    const { name, times, price, message } = await partsOf(
      canvasElement,
      'Jordan Lee',
    )
    await expect(price.left).toBe(name.left)
    await expect(price.top).toBeGreaterThanOrEqual(times.bottom)
    await expect(getComputedStyle(message).paddingLeft).toBe('0px')
  },
}

/** BE-130: the worker's title (Unlimited) as a pill after the name. */
export const WithTitle: Story = {
  args: { workerTitle: 'Plumber', showVerified: true },
  play: async ({ canvasElement }) => {
    const pill = canvasElement.querySelector('[data-worker-title]')
    await expect(pill).toHaveTextContent('Plumber')
    await expect(pill).toBeVisible()
  },
}

/** Another worker's quote (FE-370): never their title, whatever is passed in. */
export const AnonymousNeverShowsTitle: Story = {
  args: { anonymous: true, workerTitle: 'Plumber' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-worker-title]')).toBeNull()
    await expect(within(canvasElement).queryByText('Plumber')).toBeNull()
  },
}
