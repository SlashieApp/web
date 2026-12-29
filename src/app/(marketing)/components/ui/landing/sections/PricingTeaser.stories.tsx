import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'

import { storyPricing } from '@/app/(marketing)/[locale]/pricing/components/pricingStoryFixtures'
import pricingBag from '@/app/(marketing)/[locale]/pricing/i11n.json'
import {
  MarketingFrame,
  SectionRule,
} from '@/app/(marketing)/components/layout/MarketingFrame'
import messages from '@/app/(marketing)/i11n.json'
import { formatMessage } from '@/i18n/loadPageI11n'

import { PricingTeaser } from './PricingTeaser'
import { landingPricing } from './landingPricing'

const copy = messages.en.landing.pricingTeaser
const zhCopy = messages.zh_hk.landing.pricingTeaser
const eyebrow = messages.en.header.nav.pricing

/** The character the product's copy never uses, built here so no source line carries it. */
const EM_DASH = String.fromCodePoint(0x2014)

/** Resolved token values the stories check. */
const WHITE = 'rgb(255, 255, 255)'
const PLUM = 'rgb(105, 56, 239)'
const BORDER_DEFAULT = 'rgb(228, 228, 231)'
const BORDER_STRONG = 'rgb(212, 212, 216)'
const TEXT_MUTED = 'rgb(82, 82, 91)'
const INK = 'rgb(10, 21, 18)'
/**
 * Green 400, 600 and 800: none of them belongs in this section, but the green
 * 600 icon of the head's eyebrow (an eyebrow icon is green 600 by the spec).
 */
const GREENS = ['rgb(0, 220, 130)', 'rgb(2, 165, 103)', 'rgb(5, 104, 63)']
const GREEN_600 = 'rgb(2, 165, 103)'

/** Story-only: the section in the marketing frame, between two section rules, as `home/page.tsx` sets it. */
const withFrame: Decorator = (Story) => (
  <MarketingFrame>
    <SectionRule />
    <Story />
    <SectionRule />
  </MarketingFrame>
)

type Parts = {
  section: HTMLElement
  heading: HTMLElement
  free: HTMLElement
  premium: HTMLElement
  cta: HTMLElement
}

/** The pieces of the section, found by the hooks and roles it exposes. */
function parts(canvasElement: HTMLElement): Parts {
  const canvas = within(canvasElement)
  const section = canvasElement.querySelector<HTMLElement>(
    '[data-pricing-teaser]',
  )
  const free = canvasElement.querySelector<HTMLElement>(
    '[data-pricing-plan="free"]',
  )
  const premium = canvasElement.querySelector<HTMLElement>(
    '[data-pricing-plan="premium"]',
  )
  if (!section || !free || !premium) throw new Error('The section is missing')
  return {
    section,
    heading: canvas.getByRole('heading', { level: 2 }),
    free,
    premium,
    cta: canvas.getByRole('link'),
  }
}

function box(node: HTMLElement) {
  return node.getBoundingClientRect()
}

const meta = {
  title: 'Marketing/Landing/PricingTeaser',
  component: PricingTeaser,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    copy,
    eyebrow,
    // The lines the page builds from live pricing (a 180-day trial).
    pricing: landingPricing(storyPricing, copy, pricingBag.en),
    ctaLabel: messages.en.common.ctas.viewPricing,
    pricingHref: '/pricing',
  },
  decorators: [withFrame],
} satisfies Meta<typeof PricingTeaser>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Desktop, live pricing with a trial: the head and the pill on the left, the two
 * plan cards on the right. Both cards are the product's card (white, a 1px
 * hairline, `e1`, 12px corners) with the text at the start; the paid plan keeps
 * plum for its label, its sparkle and its hairline, and nothing else is plum:
 * the pill is the outline pill, so the section has no filled accent. There is
 * no green in the section and nothing heavier than 600.
 */
export const Default: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const { section, heading, free, premium, cta } = parts(canvasElement)
    const canvas = within(canvasElement)

    // A landmark named by its heading, with one h3 per plan.
    await expect(canvas.getByRole('region', { name: copy.heading })).toBe(
      section,
    )
    await expect(heading).toHaveTextContent(copy.heading)
    const plans = canvas.getAllByRole('heading', { level: 3 })
    await expect(plans.map((plan) => plan.textContent)).toEqual([
      args.pricing.freeHeadline,
      args.pricing.headline,
    ])

    // Today's strings only, and no em dash anywhere.
    await expect(section.textContent).not.toContain(EM_DASH)
    await expect(canvas.getByText(copy.body)).toBeVisible()
    await expect(canvas.getByText(copy.freePlanLabel)).toBeVisible()
    await expect(canvas.getByText(copy.freeBody)).toBeVisible()
    await expect(canvas.getByText(args.pricing.productName)).toBeVisible()
    await expect(canvas.getByText(args.pricing.subline)).toBeVisible()

    // The page's white: an opaque panel.
    await expect(getComputedStyle(section).backgroundColor).toBe(WHITE)

    // Both cards: white, a 1px hairline, 12px corners, e1 (a soft ink shadow).
    for (const card of [free, premium]) {
      const style = getComputedStyle(card)
      await expect(style.backgroundColor).toBe(WHITE)
      await expect(style.borderTopWidth).toBe('1px')
      await expect(style.borderTopLeftRadius).toBe('12px')
      // A card is flat at rest (FE-673): the hairline alone holds it.
      await expect(style.boxShadow).toBe('none')
      await expect(style.textAlign).toMatch(/^(start|left)$/)
    }
    await expect(getComputedStyle(free).borderTopColor).toBe(BORDER_DEFAULT)
    await expect(getComputedStyle(premium).borderTopColor).toBe(PLUM)

    // The labels: muted for the free plan, plum with its sparkle for the paid one.
    await expect(
      getComputedStyle(canvas.getByText(copy.freePlanLabel)).color,
    ).toBe(TEXT_MUTED)
    const premiumLabel = canvas.getByText(args.pricing.productName)
    await expect(getComputedStyle(premiumLabel).color).toBe(PLUM)
    await expect(premium.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    await expect(free.querySelector('svg')).toBeNull()

    // The head has its eyebrow (the nav's "Pricing") with a green 600 icon.
    const eyebrowText = canvas.getByText(eyebrow)
    await expect(getComputedStyle(eyebrowText).textTransform).toBe('uppercase')
    await expect(eyebrowText.previousElementSibling).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    await expect(
      getComputedStyle(eyebrowText.previousElementSibling as Element).color,
    ).toBe(GREEN_600)

    // The headlines are figures: headings at 600 in ink with tabular figures.
    for (const plan of plans) {
      const style = getComputedStyle(plan)
      await expect(Number(style.fontWeight)).toBe(600)
      await expect(style.color).toBe(INK)
      await expect(style.fontSize).toBe('24px')
      await expect(style.fontVariantNumeric).toContain('tabular-nums')
    }

    // The pill: the pricing link, the outline pill (white, a 1px strong
    // hairline, an ink label, not a plum fill), 44px, fully round.
    await expect(cta).toHaveAttribute('href', args.pricingHref)
    await expect(cta).toHaveTextContent(args.ctaLabel)
    const pill = getComputedStyle(cta)
    await expect(pill.backgroundColor).toBe(WHITE)
    await expect(pill.color).toBe(INK)
    await expect(pill.borderTopWidth).toBe('1px')
    await expect(pill.borderTopColor).toBe(BORDER_STRONG)
    await expect(Number(pill.fontWeight)).toBe(500)
    await expect(Number.parseFloat(pill.borderTopLeftRadius)).toBeGreaterThan(
      box(cta).height / 2 - 1,
    )
    await expect(box(cta).height).toBeGreaterThanOrEqual(44)

    // Plum is the paid plan's alone: nothing outside its card is plum (the
    // pill and the free plan are not).
    for (const node of [...section.querySelectorAll<HTMLElement>('*')].filter(
      (element) => !premium.contains(element),
    )) {
      const style = getComputedStyle(node)
      for (const value of [
        style.color,
        style.backgroundColor,
        style.borderTopColor,
      ]) {
        await expect(value).not.toBe(PLUM)
      }
    }

    // Green stops at the door: no green text, fill or line, and nothing over
    // 600. The one exception is the eyebrow's green 600 icon (and the svg
    // inside it, which draws with its colour).
    const eyebrowIcon = eyebrowText.previousElementSibling as Element
    for (const node of [
      section,
      ...section.querySelectorAll<HTMLElement>('*'),
    ]) {
      const style = getComputedStyle(node)
      const inEyebrowIcon = eyebrowIcon.contains(node)
      for (const value of [
        style.color,
        style.backgroundColor,
        style.borderTopColor,
        style.borderLeftColor,
      ]) {
        if (inEyebrowIcon && value === GREEN_600) continue
        await expect(GREENS).not.toContain(value)
      }
      await expect(Number(style.fontWeight)).toBeLessThanOrEqual(600)
    }

    // Desktop: the head and the pill in the left column, the cards in the right
    // one, side by side at one height, the pill straight under the head.
    const [head, left, right, button] = [heading, free, premium, cta].map(box)
    await expect(left.top).toBe(right.top)
    await expect(left.height).toBe(right.height)
    await expect(right.left).toBeGreaterThan(left.right)
    await expect(head.right).toBeLessThan(left.left)
    await expect(button.left).toBe(head.left)
    await expect(button.top).toBeGreaterThan(head.bottom)
    await expect(button.right).toBeLessThan(left.left)
    await expect(head.top).toBeGreaterThanOrEqual(left.top - 4)

    // Inside the page column: no sideways scroll.
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/** Live pricing without a trial: the premium card leads with the price. */
export const PriceOnly: Story = {
  args: {
    pricing: landingPricing(
      { ...storyPricing, trialDays: null },
      copy,
      pricingBag.en,
    ),
  },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { premium } = parts(canvasElement)
    await expect(within(premium).getByRole('heading')).toHaveTextContent(
      '£19.99 / month',
    )
    await expect(
      within(premium).getByText(copy.unlimitedSublineFallback),
    ).toBeVisible()
  },
}

/**
 * Pricing unavailable (the API reports none, or the fetch failed): no card
 * carries a number. The free plan reads "Free quotes every month" and the paid
 * one says "Unlimited quotes" once, with no price or trial claim.
 */
export const PricingUnavailable: Story = {
  args: { pricing: landingPricing(null, copy, pricingBag.en) },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { section, free, premium } = parts(canvasElement)
    await expect(within(free).getByRole('heading')).toHaveTextContent(
      copy.freeHeadlineFallback,
    )
    await expect(within(premium).getByRole('heading')).toHaveTextContent(
      copy.unlimitedHeadlineFallback,
    )
    // No quota, price or trial: no digit in either card.
    await expect(free.textContent).not.toMatch(/\d/)
    await expect(premium.textContent).not.toMatch(/\d/)
    await expect(
      premium.textContent?.split(copy.unlimitedHeadlineFallback),
    ).toHaveLength(2)
    await expect(section.textContent).not.toContain(EM_DASH)
  },
}

/** Long trial and price lines: both cards keep equal height, wrap cleanly and stay in their column. */
export const LongText: Story = {
  args: {
    pricing: {
      productName: 'Slashie Pro for busy local workers',
      headline: 'Your first three months free, no card needed up front',
      subline: formatMessage(copy.unlimitedSublineWithPrice, {
        priceLine: '£9.99/month, billed monthly, cancel any time',
      }),
      freeHeadline: formatMessage(copy.freeHeadline, { count: 3 }),
    },
  },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { section, free, premium, cta } = parts(canvasElement)
    const [left, right] = [free, premium].map(box)
    await expect(left.top).toBe(right.top)
    await expect(left.height).toBe(right.height)
    // The long headline wraps to several lines inside its card.
    const headline = within(premium).getByRole('heading')
    await expect(box(headline).height).toBeGreaterThan(30 * 2 - 1)
    await expect(box(headline).right).toBeLessThanOrEqual(right.right)
    // The pill still sits in the left column.
    await expect(box(cta).right).toBeLessThan(left.left)
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    await expect(section).toBeVisible()
  },
}

/**
 * Phone width (320px, the narrowest): one column in reading order (head, the
 * free plan, the paid plan, the pill), inside the page's gutters, no sideways
 * scroll.
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { heading, free, premium, cta } = parts(canvasElement)
    const [head, first, second, button] = [heading, free, premium, cta].map(box)
    await expect(first.top).toBeGreaterThanOrEqual(head.bottom)
    await expect(second.top).toBeGreaterThanOrEqual(first.bottom)
    await expect(button.top).toBeGreaterThanOrEqual(second.bottom)
    await expect(first.left).toBe(second.left)
    await expect(first.width).toBe(second.width)
    await expect(first.left).toBe(head.left)
    await expect(button.left).toBe(head.left)
    await expect(first.left).toBeGreaterThanOrEqual(16)
    await expect(second.right).toBeLessThanOrEqual(
      canvasElement.clientWidth - 16,
    )
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/**
 * A tablet (834px, below `lg`): the head, then the two cards side by side at one
 * height, then the pill, all at the start.
 */
export const Tablet: Story = {
  globals: { viewport: { value: 'tablet', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { heading, free, premium, cta } = parts(canvasElement)
    const [head, left, right, button] = [heading, free, premium, cta].map(box)
    await expect(left.top).toBeGreaterThanOrEqual(head.bottom)
    await expect(left.top).toBe(right.top)
    await expect(left.height).toBe(right.height)
    await expect(right.left).toBeGreaterThan(left.right)
    await expect(button.top).toBeGreaterThanOrEqual(left.bottom)
    await expect(button.left).toBe(head.left)
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/**
 * Traditional Chinese copy: the paid plan's trial line is Chinese, built from
 * the trial days, not the API's English label ("6 months free").
 */
export const TraditionalChinese: Story = {
  args: {
    copy: zhCopy,
    eyebrow: messages.zh_hk.header.nav.pricing,
    pricing: landingPricing(storyPricing, zhCopy, pricingBag.zh_hk),
    ctaLabel: messages.zh_hk.common.ctas.viewPricing,
  },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const { premium } = parts(canvasElement)
    await expect(within(premium).getByRole('heading')).toHaveTextContent(
      formatMessage(pricingBag.zh_hk.plans.trial.months, { count: 6 }),
    )
    // Never the API's English trial label (deprecated, BE-88).
    await expect(premium.textContent).not.toContain('6 months free')
    await expect(
      canvas.getByRole('region', { name: zhCopy.heading }),
    ).toBeVisible()
    await expect(canvas.getByText(zhCopy.freePlanLabel)).toBeVisible()
    await expect(canvas.getByText(args.eyebrow)).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: args.ctaLabel }),
    ).toBeVisible()
  },
}
