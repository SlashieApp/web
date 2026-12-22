import type { WorkerMembershipSnapshot } from '@/app/(dashboard)/helpers/workerMembershipHelpers'

/** Where the viewer's plan stands (README.md). */
export type BillingView =
  | 'customer'
  | 'workerSetup'
  | 'loading'
  | 'priceUnavailable'
  | 'free'
  | 'lapsed'
  | 'trialing'
  | 'subscribed'
  | 'cancelling'
  | 'paymentProblem'
  | 'paused'
  | 'incomplete'
  | 'activating'
  | 'activationDelayed'

export type BillingViewInput = {
  /**
   * The signed-in viewer's worker profile; null for customers. `membership`
   * is the account's (`me.membership`, BE-145); null while it loads.
   */
  worker: {
    setupComplete: boolean
    membership: Pick<
      WorkerMembershipSnapshot,
      | 'hasPro'
      | 'canUpgrade'
      | 'canStartTrial'
      | 'cancelAtPeriodEnd'
      | 'subscriptionStatus'
    > | null
  } | null
  /** The Pricing query (price, interval, trial). */
  pricing: 'loading' | 'ready' | 'failed'
  /** Back from Checkout: still waiting for Stripe, or waited too long. */
  checkout: 'returning' | 'delayed' | null
}

/** Copy keys under `views` in ../i11n.json. */
export type BillingCardTitle = 'finishSetup' | 'free' | 'unlimited'

export type BillingBadge =
  | 'free'
  | 'trial'
  | 'active'
  | 'ending'
  | 'paymentProblem'
  | 'paused'
  | 'notFinished'
  | 'activating'

export type BillingAction =
  | 'becomeWorker'
  | 'finishSetup'
  | 'startTrial'
  | 'resubscribe'
  | 'manageBilling'
  | 'keepUnlimited'
  | 'fixPayment'
  | 'checkAgain'
  | 'retryPricing'

/** The price line, over the button. */
export type BillingPriceLine =
  | 'trialThenPrice'
  | 'thenPrice'
  | 'price'
  | 'loading'

/** Body copy key under `views.bodies`. */
export type BillingBody =
  | 'customer'
  | 'workerSetup'
  | 'free'
  | 'priceUnavailable'
  | 'lapsed'
  | 'trialing'
  | 'subscribed'
  | 'cancelling'
  | 'paymentProblem'
  | 'paused'
  | 'incomplete'
  | 'activating'
  | 'activationDelayed'

/** The membership date the body names; `periodEnd` is when access stops. */
export type BillingDate =
  | 'canceledAt'
  | 'trialEndsAt'
  | 'currentPeriodEnd'
  | 'periodEnd'

export type BillingViewConfig = {
  title: BillingCardTitle
  body: BillingBody
  /** Fills `{date}` in the body; without one the `…NoDate` copy is used. */
  date: BillingDate | null
  badge: {
    label: BillingBadge
    tone: 'neutral' | 'success' | 'warning' | 'danger'
  } | null
  /**
   * Leads with the quotes sent this month: what Slashie Pro gave them, while
   * they have it (FE-701).
   */
  quotesSent: boolean
  /** Shows the free quota meter (free plans only; not while payment fails). */
  meter: boolean
  price: BillingPriceLine | null
  action: BillingAction | null
  /**
   * The button is outlined, not green: Manage billing on a plan that is going
   * well, which is where people go to cancel.
   */
  quietAction: boolean
  /** "Cancel anytime in Manage billing." under the button. */
  cancelAnytime: boolean
  /** A spinner while Stripe confirms the plan. */
  busy: boolean
}
