import type { ApolloClient } from '@apollo/client/core'
import { WorkerSubscriptionStatus } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'

import {
  type StoryResponse,
  withSession,
} from '@/app/(auth)/helpers/authStoryDecorator'
import {
  type StoryMembershipKind,
  storyMe,
  storyMembership,
  storyWorkerDraft,
  storyWorkerMe,
} from '@/app/(auth)/helpers/authStoryFixtures'
import type { MeSnapshot } from '@/app/(auth)/store/user'
import { DashboardPageLayout } from '@/app/(dashboard)/components/layout/DashboardPageLayout'
import { expectColumnPage } from '@/app/(dashboard)/components/layout/pageRules.testing'
import { storyPricing } from '@/app/(marketing)/[locale]/pricing/components/pricingStoryFixtures'
import Pricing from '@/app/(marketing)/[locale]/pricing/graphql/Pricing.gql'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { BillingScreen } from './BillingScreen'

const seedPricing = (client: ApolloClient) =>
  client.writeQuery({ query: Pricing, data: { pricing: storyPricing } })

/** A signed-in session; pricing is loaded unless a story says otherwise. */
function screenFor(
  me: MeSnapshot,
  pricing: 'ready' | 'loading' | 'failed' = 'ready',
): Story {
  const responses: Record<string, StoryResponse> =
    pricing === 'failed'
      ? { Pricing: { kind: 'graphqlError', code: 'INTERNAL_SERVER_ERROR' } }
      : {}
  return {
    decorators: [
      withSession({
        me,
        responses,
        seed: pricing === 'ready' ? seedPricing : undefined,
      }),
    ],
  }
}

const worker = (kind: StoryMembershipKind) =>
  storyWorkerMe({ membership: storyMembership(kind) })

const meta = {
  title: 'Dashboard/Billing/BillingScreen',
  component: BillingScreen,
  parameters: {
    layout: 'padded',
    nextjs: { navigation: { pathname: '/billing' } },
  },
  // In the settings home, as the group's layout draws it.
  render: () => (
    <DashboardPageLayout>
      <BillingScreen />
    </DashboardPageLayout>
  ),
} satisfies Meta<typeof BillingScreen>

export default meta
type Story = StoryObj<typeof meta>

/**
 * `customer` (FE-591; Ryan 21 Nov): Slashie Pro for customers is coming soon,
 * with Become a worker. No meter, price or code field.
 */
export const Customer: Story = {
  ...screenFor(storyMe()),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Plan & billing' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(await canvas.findByText('Slashie Pro')).toBeVisible()
    await expect(
      canvas.getByText(
        'Slashie Pro for customers is coming soon. Workers can get it now for unlimited quotes.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Become a worker' }),
    ).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Have a code?' }),
    ).toBeNull()
  },
}

/** `workerSetup`: Finish setup before any plan. */
export const WorkerSetup: Story = {
  ...screenFor(storyWorkerMe({ worker: storyWorkerDraft() })),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', {
        name: 'Finish setup',
      }),
    ).toBeVisible()
  },
}

/** `free`: the meter, Start free trial and "6 months free, then £19.99 / month". */
export const Free: Story = {
  ...screenFor(worker('free')),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('1 of 3 used')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Start free trial' }),
    ).toBeVisible()
    await expect(
      canvas.getByText('6 months free, then £19.99 / month'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Compare plans' }),
    ).toBeVisible()
    // FE-586: Start free trial opens Checkout, so "Have a code?" sits under it.
    await expect(
      canvas.getByRole('button', { name: 'Have a code?' }),
    ).toBeVisible()
  },
}

/** `loading`: no offer until the price is known. */
export const PriceLoading: Story = {
  ...screenFor(worker('free'), 'loading'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('1 of 3 used')).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Start free trial' }),
    ).toBeNull()
  },
}

/** `priceUnavailable`: the price failed, so Try again instead of an offer. */
export const PriceUnavailable: Story = {
  ...screenFor(worker('free'), 'failed'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('We couldn’t load the price right now.'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Try again' }),
    ).toBeVisible()
  },
}

/** `lapsed`: Resubscribe at the price, with no trial claim. */
export const Lapsed: Story = {
  ...screenFor(worker('canceled')),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Resubscribe' }),
    ).toBeVisible()
    await expect(canvas.getByText('£19.99 / month')).toBeVisible()
    await expect(canvas.queryByText(/months free/)).toBeNull()
  },
}

/**
 * `trialing`, with no quotes sent yet this month: it says so and links to
 * Search. Free until the date, then the price; Manage billing is outlined.
 */
export const Trialing: Story = {
  ...screenFor(worker('trial')),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('No quotes sent yet this month'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'Browse tasks' }),
    ).toHaveAttribute('href', '/search')
    await expect(canvas.getByText('Free until 9 Dec 2026.')).toBeVisible()
    await expect(canvas.getByText('Then £19.99 / month')).toBeVisible()
    await expect(
      canvas.getByText('Cancel anytime in Manage billing.'),
    ).toBeVisible()
    // Manage billing opens Stripe's portal, not Checkout: no code field.
    await expect(
      canvas.queryByRole('button', { name: 'Have a code?' }),
    ).toBeNull()
  },
}

/** The colour of a green (primary) button, to say which buttons are not. */
const greenOf = (el: HTMLElement) => {
  const probe = el.ownerDocument.createElement('span')
  probe.style.color = 'var(--chakra-colors-action-primary)'
  el.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

const fillOf = (el: HTMLElement) => getComputedStyle(el).backgroundColor

/**
 * `subscribed` (FE-701): the quotes sent this month lead, with how many the
 * free plan would have stopped, then when it renews and the price over the
 * button. Manage billing, where people go to cancel, is not green, so the
 * page has no green button.
 */
export const Subscribed: Story = {
  ...screenFor(
    storyWorkerMe({
      membership: storyMembership('active', { quotesUsedThisMonth: 14 }),
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const sent = await canvas.findByText('quotes sent this month')
    await expect(sent.closest('p')).toHaveTextContent(
      '14 quotes sent this month',
    )
    await expect(
      canvas.getByText('11 more than the free plan allows.'),
    ).toBeVisible()
    await expect(canvas.getByText('Renews on 9 Jan 2027.')).toBeVisible()
    const manage = canvas.getByRole('button', { name: 'Manage billing' })
    await expect(fillOf(manage)).not.toBe(greenOf(manage))
    const price = canvas.getByText('£19.99 / month')
    await expect(price.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      manage.getBoundingClientRect().top,
    )
  },
}

/** Within what the free plan allows: the figure, and no comparison. */
export const SubscribedOneQuote: Story = {
  ...screenFor(
    storyWorkerMe({
      membership: storyMembership('active', { quotesUsedThisMonth: 1 }),
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const sent = await canvas.findByText('quote sent this month')
    await expect(sent.closest('p')).toHaveTextContent('1 quote sent this month')
    await expect(canvas.queryByText(/more than the free plan/)).toBeNull()
  },
}

/** `cancelling`: Ending, unlimited until the date, Keep Slashie Pro. */
export const Cancelling: Story = {
  ...screenFor(worker('activeCancelling')),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Ending')).toBeVisible()
    // What they would lose leads, and keeping it is the green button.
    await expect(canvas.getByText('quotes sent this month')).toBeVisible()
    const keep = canvas.getByRole('button', { name: 'Keep Slashie Pro' })
    await expect(fillOf(keep)).toBe(greenOf(keep))
  },
}

/**
 * `cancelling` for Unlimited given by Slashie until a date (BE-119): no Stripe
 * plan, so Keep starts Checkout (the first charge is on the end date).
 */
export const GivenUntilDate: Story = {
  ...screenFor(
    storyWorkerMe({
      membership: storyMembership('activeCancelling', {
        canManageBilling: false,
        canUpgrade: true,
      }),
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Ending')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Keep Slashie Pro' }),
    ).toBeVisible()
  },
}

/** Unlimited given by Slashie with no end (BE-119): nothing to manage, no button. */
export const GivenNoEnd: Story = {
  ...screenFor(
    storyWorkerMe({
      membership: storyMembership('active', {
        canManageBilling: false,
        canUpgrade: false,
        currentPeriodEnd: null,
      }),
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Active')).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Manage billing' }),
    ).toBeNull()
  },
}

/** `paymentProblem`: Fix payment, and no free quota meter. */
export const PaymentProblem: Story = {
  ...screenFor(worker('pastDue')),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Fix payment' }),
    ).toBeVisible()
    await expect(canvas.queryByText(/of 3 used/)).toBeNull()
    await expect(canvas.queryByText(/months free/)).toBeNull()
  },
}

/** Back from Checkout: Activating, with no button to start another. */
export const Activating: Story = {
  ...screenFor(worker('free')),
  parameters: {
    nextjs: {
      navigation: { pathname: '/billing', query: { checkout: 'success' } },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Activating')).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Start free trial' }),
    ).toBeNull()
  },
}

/**
 * FE-746: the connection drops while the plan is checked. The card says it is
 * taking longer and offers Check again: it does not wait for ever.
 */
export const CheckFailsOffline: Story = {
  decorators: [
    withSession({
      me: storyWorkerMe({
        membership: storyMembership('free', {
          subscriptionStatus: WorkerSubscriptionStatus.Incomplete,
        }),
      }),
      responses: {
        SyncWorkerBilling: { kind: 'networkError' },
        Me: { kind: 'networkError' },
      },
      seed: seedPricing,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Check again' }),
    )
    await expect(
      await canvas.findByText(
        'This is taking longer than usual. Check again in a minute.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Check again' }),
    ).toBeEnabled()
  },
}

/** zh-HK: the plan card in Traditional Chinese, dates included. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/billing' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
    withSession({ me: worker('trial'), seed: seedPricing }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: '設定' }),
    ).toBeVisible()
    await expect(canvas.getByText('之後 £19.99 / 月')).toBeVisible()
  },
}

/** Phones: one column, Back in the header, the button in the first screen. */
export const Phone: Story = {
  ...screenFor(worker('free')),
  ...viewportAt(390),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Go back' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Start free trial' }),
    ).toBeVisible()
    expectColumnPage(canvasElement, 390)
  },
}

/**
 * Desktop (R2, R3): the header on the logo line and spanning the container,
 * the plan card in a 720 column left-aligned on the same line, never centred.
 */
export const Tablet: Story = {
  ...screenFor(worker('free')),
  ...viewportAt(1024),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectColumnPage(canvasElement, 1024)
  },
}

export const Desktop: Story = {
  ...screenFor(worker('active')),
  ...viewportAt(1366),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectColumnPage(canvasElement, 1366)
  },
}

export const DesktopWide: Story = {
  ...screenFor(worker('free')),
  ...viewportAt(1920),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', { level: 1 })
    expectColumnPage(canvasElement, 1920)
  },
}
