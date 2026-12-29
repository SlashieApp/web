'use client'

import {
  Box,
  HStack,
  Heading,
  Skeleton,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react'

import type { WorkerMembershipSnapshot } from '@/app/(dashboard)/helpers/workerMembershipHelpers'
import {
  pricingPriceLine,
  pricingTrialLength,
} from '@/app/(marketing)/[locale]/pricing/helpers/formatPricing'
import type { PricingRecord } from '@/app/(marketing)/[locale]/pricing/helpers/getPricingForPage'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure } from '@/theme/styles'
import { APP_HOME } from '@/utils/appRoutes'
import { Badge, Button, Card, Link, SuccessTick, momentSettleCss } from '@ui'
import type { ReactNode } from 'react'

import bag from '../../i11n.json'
import type { BillingAction, BillingDate, BillingViewConfig } from '../../views'
import { BillingQuoteMeter } from './BillingQuoteMeter'

export type BillingPlanCardProps = {
  config: BillingViewConfig
  membership: WorkerMembershipSnapshot | null
  pricing: PricingRecord | null
  /** Formats a membership date in the page's language. */
  formatDate: (value: string | null | undefined) => string | null
  /** When the free allowance resets (formatted). */
  resetsOn: string | null
  actionLoading: boolean
  onAction: (action: BillingAction) => void
  /** "Have a code?" under the button, when it starts Checkout (FE-586). */
  promo?: ReactNode
  /**
   * Slashie Pro has just become active on this visit (back from Checkout):
   * the card plays the success moment once. Its title says so, it settles
   * in and a tick draws beside the badge. No pop-up as well (motion group C,
   * Ryan 22 Nov).
   */
  justActivated?: boolean
}

function membershipDate(
  membership: WorkerMembershipSnapshot | null,
  date: BillingDate,
): string | null {
  if (!membership) return null
  if (date === 'periodEnd') {
    return membership.currentPeriodEnd ?? membership.trialEndsAt ?? null
  }
  return membership[date] ?? null
}

/**
 * What Slashie Pro gave them this month (FE-701): the quotes sent as one large
 * figure, and how many of those the free plan would have stopped. The count is
 * the API's: tasks quoted on this month, less the quotes withdrawn or expired.
 */
function QuotesSent({ membership }: { membership: WorkerMembershipSnapshot }) {
  const t = useI11n(bag).views.quotesSent
  const sent = membership.quotesUsedThisMonth
  const beyondFree = sent - membership.freeQuotesPerMonth

  if (sent === 0) {
    return (
      <Stack gap={1} align="flex-start" data-quotes-sent="0">
        <Text fontWeight={500}>{t.none}</Text>
        <Text fontSize="sm" color="text.muted">
          {t.noneBody}
        </Text>
        <Link href={APP_HOME} fontSize="sm" fontWeight={500}>
          {t.browse}
        </Link>
      </Stack>
    )
  }

  return (
    <Stack gap={1} data-quotes-sent={sent}>
      <Text>
        <Box
          as="span"
          display="block"
          fontSize="5xl"
          lineHeight="1.1"
          letterSpacing="-0.03em"
          {...sdlFigure}
        >
          {sent}
        </Box>{' '}
        <Box as="span" display="block" fontWeight={500}>
          {sent === 1 ? t.one : t.many}
        </Box>
      </Text>
      {beyondFree > 0 ? (
        <Text fontSize="sm" color="text.muted">
          {formatMessage(t.beyondFree, { count: beyondFree })}
        </Text>
      ) : null}
    </Stack>
  )
}

/** The price line: the trial then the price, or the price on its own. */
function PriceLine({
  line,
  pricing,
}: {
  line: NonNullable<BillingViewConfig['price']>
  pricing: PricingRecord | null
}) {
  const t = useI11n(bag).views
  if (line === 'loading') return <Skeleton h="5" w="60%" borderRadius="md" />
  if (!pricing) return null
  const vars = { priceLine: pricingPriceLine(pricing, t.intervals) }
  const trial = pricingTrialLength(pricing.trialDays)
  const text =
    line === 'trialThenPrice' && trial
      ? formatMessage(t.price.trialThenPrice, {
          ...vars,
          trial: formatMessage(t.trial[trial.unit], { count: trial.count }),
        })
      : formatMessage(
          line === 'thenPrice' ? t.price.thenPrice : t.price.price,
          vars,
        )
  // Starting the trial goes through Stripe Checkout, which asks for a card
  // (FE-290): say so before the button, as Pricing does.
  const cardNeeded = line === 'trialThenPrice' && trial
  return (
    <Stack gap={0.5}>
      <Text fontSize="sm" color="text.muted">
        {text}
      </Text>
      {cardNeeded ? (
        <Text fontSize="sm" color="text.muted">
          {t.price.cardNeeded}
        </Text>
      ) : null}
    </Stack>
  )
}

/**
 * The one plan card, rendered from the view: title and badge, what Slashie Pro
 * gave them this month while they have it, one sentence with the date that
 * matters, the free quota meter when it applies, the price, and the one
 * button.
 */
export function BillingPlanCard({
  config,
  membership,
  pricing,
  formatDate,
  resetsOn,
  actionLoading,
  onAction,
  promo,
  justActivated = false,
}: BillingPlanCardProps) {
  const t = useI11n(bag).views
  // The words the pop-up used: "Slashie Pro is active".
  const activatedTitle = useI11n(bag).toasts.activatedTitle
  const date = config.date
    ? formatDate(membershipDate(membership, config.date))
    : null
  const bodies: Record<string, string> = t.bodies
  const body = config.date
    ? date
      ? formatMessage(bodies[config.body], { date })
      : bodies[`${config.body}NoDate`]
    : formatMessage(bodies[config.body], {
        count: membership?.freeQuotesPerMonth ?? 0,
      })

  return (
    <Card layout="section" p={{ base: 5, md: 6 }}>
      <Stack gap={5}>
        <HStack
          // A new key when it turns active: the moment plays on these words.
          key={justActivated ? 'activated' : 'plan'}
          data-plan-moment={justActivated ? '' : undefined}
          justify="space-between"
          align="flex-start"
          gap={3}
          aria-live="polite"
          transformOrigin="left center"
          css={justActivated ? momentSettleCss : undefined}
        >
          <Heading as="h2" fontSize="lg" letterSpacing="-0.01em">
            {justActivated ? activatedTitle : t.titles[config.title]}
          </Heading>
          {config.badge || justActivated ? (
            <HStack gap={2} flexShrink={0}>
              {justActivated ? <SuccessTick /> : null}
              {config.badge ? (
                <Badge variant={config.badge.tone} dot shape="pill">
                  {t.badges[config.badge.label]}
                </Badge>
              ) : null}
            </HStack>
          ) : null}
        </HStack>

        {config.quotesSent && membership ? (
          <QuotesSent membership={membership} />
        ) : null}

        {/* The facts read together; the meter needs room around it. */}
        <Stack gap={config.meter ? 5 : 1}>
          <HStack gap={3} align="flex-start">
            {config.busy ? <Spinner size="sm" mt={0.5} /> : null}
            <Text
              color="text.default"
              role={config.busy ? 'status' : undefined}
            >
              {body}
            </Text>
          </HStack>
          {config.meter && membership ? (
            <BillingQuoteMeter
              used={membership.quotesUsedThisMonth}
              total={membership.freeQuotesPerMonth}
              resetsOn={resetsOn}
            />
          ) : null}
          {config.price ? (
            <PriceLine line={config.price} pricing={pricing} />
          ) : null}
        </Stack>

        {config.action ? (
          <Stack gap={2} align={{ base: 'stretch', sm: 'flex-start' }}>
            <Button
              type="button"
              variant={config.quietAction ? 'secondary' : 'primary'}
              minH="44px"
              loading={actionLoading}
              onClick={() => onAction(config.action as BillingAction)}
            >
              {t.actions[config.action]}
            </Button>
            {promo}
            {config.cancelAnytime ? (
              <Text fontSize="xs" color="text.muted">
                {t.cancelAnytime}
              </Text>
            ) : null}
          </Stack>
        ) : null}
      </Stack>
    </Card>
  )
}
