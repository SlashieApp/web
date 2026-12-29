import { Box } from '@chakra-ui/react'
import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, waitFor, within } from 'storybook/test'

import cookiesBag from '@/app/(marketing)/[locale]/cookies/i11n.json'
import safetyBag from '@/app/(marketing)/[locale]/help/safety/i11n.json'
import privacyBag from '@/app/(marketing)/[locale]/privacy/i11n.json'
import termsBag from '@/app/(marketing)/[locale]/terms/i11n.json'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { fluidAt } from '@/theme/fluid'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { LegalPageLayout } from './LegalPageLayout'
import { expectMarketingPage } from './marketingLines.testing'

/** The character the product's copy never uses, built here so no source line carries it. */
const EM_DASH = String.fromCodePoint(0x2014)

/** Resolved token values the stories check. */
const WHITE = 'rgb(255, 255, 255)'
const INK = 'rgb(10, 21, 18)'
const BORDER_DEFAULT = 'rgb(228, 228, 231)'
const TEXT_MUTED = 'rgb(82, 82, 91)'
const GREEN_400 = 'rgb(0, 220, 130)'
const GREEN_600 = 'rgb(2, 165, 103)'
/** `sizes.page`: 80rem. */
const PAGE_PX = 1280

/**
 * Story-only: the page as the marketing layout holds it, on the layout's
 * canvas colour, so the frame's white is what the page shows.
 */
const withLayout: Decorator = (Story) => (
  <Box bg="bg.canvas" minH="100dvh">
    <Box as="main" id="main-content">
      <Story />
    </Box>
  </Box>
)

const meta = {
  title: 'Marketing/Layout/LegalPageLayout',
  component: LegalPageLayout,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [withLayout],
  args: {
    document: cookiesBag.en,
  },
} satisfies Meta<typeof LegalPageLayout>

export default meta
type Story = StoryObj<typeof meta>

function box(node: Element) {
  return node.getBoundingClientRect()
}

/** The pieces of the page the stories look at. */
function parts(canvasElement: HTMLElement) {
  const rails = canvasElement.querySelector<HTMLElement>(
    '[data-marketing-rails]',
  )
  const frame = rails?.parentElement
  const policy = canvasElement.querySelector<HTMLElement>(
    '[data-legal-document]',
  )
  const hero = canvasElement.querySelector<HTMLElement>('[data-legal-hero]')
  if (!rails || !frame || !policy || !hero) {
    throw new Error('The page is missing its frame, hero or document')
  }
  return {
    rails,
    frame,
    policy,
    hero,
    intro: canvasElement.querySelector<HTMLElement>('[data-legal-intro]'),
    rows: [
      ...canvasElement.querySelectorAll<HTMLElement>('[data-legal-section]'),
    ],
    rules: [
      ...canvasElement.querySelectorAll<HTMLElement>('[data-section-rule]'),
    ],
  }
}

/** Every element in the frame. */
function everyNode(root: HTMLElement) {
  return [root, ...root.querySelectorAll<HTMLElement>('*')]
}

/**
 * How many characters each line of a paragraph holds, read from where the
 * browser put every character (`counts` picks which characters are counted).
 * A paragraph with a link in it is skipped: only a lone text node is measured.
 */
function lineLengths(
  paragraph: HTMLElement,
  counts: (character: string) => boolean = () => true,
): number[] {
  const [node, ...rest] = paragraph.childNodes
  if (!node || rest.length > 0 || node.nodeType !== Node.TEXT_NODE) return []
  const text = node.textContent ?? ''
  const range = document.createRange()
  const lines = new Map<number, number>()
  for (let index = 0; index < text.length; index++) {
    range.setStart(node, index)
    range.setEnd(node, index + 1)
    const rect = range.getClientRects()[0]
    if (rect) {
      const top = Math.round(rect.top)
      lines.set(
        top,
        (lines.get(top) ?? 0) + (counts(text[index] ?? '') ? 1 : 0),
      )
    }
  }
  // The last line is a remainder, not the column's measure.
  return [...lines.values()].slice(0, -1)
}

/** Every full line of the document's body text (the section paragraphs). */
function bodyLines(
  canvasElement: HTMLElement,
  counts?: (character: string) => boolean,
) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-legal-section] p'),
  ].flatMap((paragraph) => lineLengths(paragraph, counts))
}

/** A Chinese character or full-width punctuation mark. */
const isCjk = (character: string) =>
  /[\u3000-\u9fff\uff00-\uffef]/.test(character)

/**
 * The reading column on a wide screen: the text holds 65 to 75 characters a
 * line on average (a line of short words may run a few longer), whatever the
 * document.
 */
async function expectReadingColumn(canvasElement: HTMLElement) {
  const lines = bodyLines(canvasElement)
  await expect(lines.length).toBeGreaterThan(5)
  const average = lines.reduce((sum, length) => sum + length, 0) / lines.length
  await expect(average).toBeGreaterThanOrEqual(65)
  await expect(average).toBeLessThanOrEqual(75)
  await expect(Math.max(...lines)).toBeLessThanOrEqual(80)
}

/**
 * The page in the marketing frame at desktop width (1366): a white page, a
 * rail down each side of the page column, one rule under Home's centred hero (FE-557); the
 * title is the one h1, naming the hero and the policy (an article), each section an
 * h2; the intro, then the sections as hairline rows with the heading on the
 * left and the text in the reading column; 500-weight headings, muted body, no
 * green fill and nothing heavier than 600. The title carries the footer's column
 * name as its eyebrow (`eyebrow`: "Legal", or "Support" for the safety guide)
 * with a green 600 icon.
 */
async function expectFramedDocument(
  canvasElement: HTMLElement,
  legal: {
    title: string
    description: string
    lastUpdated: string
    sections: { heading: string; id?: string }[]
  },
  eyebrow = 'Legal',
) {
  const canvas = within(canvasElement)
  const { rails, frame, policy, hero, intro, rows, rules } =
    parts(canvasElement)

  // One h1, centred, in Home's hero (FE-557); it names the hero (a region)
  // and the policy (an article).
  await expect(canvas.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  const title = canvas.getByRole('heading', { level: 1, name: legal.title })
  await waitFor(() => expect(title).toBeVisible(), { timeout: 4000 })
  await expect(getComputedStyle(title).textAlign).toBe('center')
  await expect(canvas.getByRole('region', { name: legal.title })).toBe(hero)
  await expect(canvas.getAllByRole('region')).toHaveLength(1)
  await expect(canvas.getByRole('article', { name: legal.title })).toBe(policy)
  await expect(
    canvas
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual(legal.sections.map((section) => section.heading))
  await expect(frame.textContent).not.toContain(EM_DASH)
  // The description and Last updated under the title, centred; no back
  // button and no page header bar any more.
  const description = within(hero).getByText(legal.description)
  await expect(box(description).top).toBeGreaterThan(box(title).bottom)
  const updated = hero.querySelector('[data-legal-updated]') as HTMLElement
  await expect(updated).toHaveTextContent(legal.lastUpdated)
  await expect(box(updated).top).toBeGreaterThan(box(description).bottom)
  await expect(canvas.queryByRole('button', { name: /back/i })).toBeNull()
  await expect(
    canvasElement.querySelector('[data-sticky-header-title]'),
  ).toBeNull()

  // The eyebrow: the footer's column name over the title, caps, with a green
  // 600 icon before it, centred over the title.
  const label = canvas.getByText(eyebrow)
  await expect(getComputedStyle(label).textTransform).toBe('uppercase')
  await expect(box(label).bottom).toBeLessThanOrEqual(box(title).top)
  const icon = label.previousElementSibling as HTMLElement
  await expect(icon).toHaveAttribute('aria-hidden', 'true')
  await expect(getComputedStyle(icon).color).toBe(GREEN_600)
  const eyebrowBox = hero.querySelector('[data-hero-eyebrow]') as HTMLElement
  const centre = (r: DOMRect) => r.left + r.width / 2
  await expect(
    Math.abs(centre(box(eyebrowBox)) - centre(box(title))),
  ).toBeLessThan(2)

  // A white page; the rails bound the page column; one full-width rule sits
  // between the page header and the policy.
  await expect(getComputedStyle(frame).backgroundColor).toBe(WHITE)
  await expect(getComputedStyle(rails).display).toBe('block')
  const column = rails.firstElementChild as HTMLElement
  const edge = getComputedStyle(column)
  for (const side of ['Left', 'Right'] as const) {
    await expect(edge[`border${side}Width`]).toBe('1px')
    await expect(edge[`border${side}Color`]).toBe(BORDER_DEFAULT)
  }
  await expect(box(column).width).toBe(Math.min(box(frame).width, PAGE_PX))
  await expect(rules).toHaveLength(1)
  const [rule] = rules as [HTMLElement]
  await expect(box(rule).width).toBe(box(frame).width)
  await expect(box(rule).height).toBe(1)
  await expect(getComputedStyle(rule).backgroundColor).toBe(BORDER_DEFAULT)
  await expect(box(rule).top).toBeGreaterThanOrEqual(box(hero).bottom - 1)
  await expect(box(rule).bottom).toBeLessThanOrEqual(box(policy).top + 1)

  // The rhythm: a section's 128px under the policy; none above it, because the
  // page's rule is the first row's hairline and the first row has the same 40px
  // every row has (it was 128px over the intro against 40px between the rows).
  await expect(getComputedStyle(policy).paddingTop).toBe('0px')
  await expect(getComputedStyle(policy).paddingBottom).toBe('128px')
  const opening = (intro ?? rows[0])?.querySelector('p') as HTMLElement
  await expect(Math.abs(box(opening).top - box(rule).bottom - 40)).toBeLessThan(
    1,
  )

  // The rows: a hairline above each (the first, with no intro, takes none:
  // the page's rule does that), square, on the white page.
  await expect(rows).toHaveLength(legal.sections.length)
  for (const [index, row] of rows.entries()) {
    const style = getComputedStyle(row)
    const first = index === 0 && !intro
    await expect(style.borderTopWidth).toBe(first ? '0px' : '1px')
    await expect(style.borderTopColor).toBe(BORDER_DEFAULT)
    await expect(style.borderTopLeftRadius).toBe('0px')
    await expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(style.paddingTop).toBe('40px')
    await expect(style.paddingBottom).toBe(
      index === rows.length - 1 ? '0px' : '40px',
    )
  }

  // The heading on the left, the text in the reading column on the right, the
  // two starting on one line.
  for (const row of rows) {
    const heading = within(row).getByRole('heading', { level: 2 })
    const first = row.querySelector('p') as HTMLElement
    await expect(box(heading).left).toBeLessThan(box(first).left)
    await expect(box(heading).right).toBeLessThanOrEqual(box(first).left)
    await expect(Math.abs(box(heading).top - box(first).top)).toBeLessThan(1)
    await expect(box(first).right).toBeLessThanOrEqual(box(policy).right)
    // Heading 24/30 at 500, tracking -0.02em, ink; text 16/24, muted.
    const head = getComputedStyle(heading)
    await expect(head.fontSize).toBe('24px')
    await expect(head.lineHeight).toBe('30px')
    await expect(Number(head.fontWeight)).toBe(500)
    await expect(head.letterSpacing).toBe('-0.48px')
    await expect(head.color).toBe(INK)
    await expect(head.textAlign).toMatch(/^(start|left)$/)
    for (const paragraph of row.querySelectorAll('p')) {
      const text = getComputedStyle(paragraph)
      await expect(text.fontSize).toBe('16px')
      await expect(text.lineHeight).toBe('24px')
      await expect(text.color).toBe(TEXT_MUTED)
      // 32em of 16px: the reading column.
      await expect(text.maxWidth).toBe('512px')
    }
  }

  // The intro: 18/28 in ink, the same reading column (32em of 18px), in the
  // text's column.
  if (intro) {
    for (const paragraph of intro.querySelectorAll('p')) {
      const text = getComputedStyle(paragraph)
      await expect(text.fontSize).toBe('18px')
      await expect(text.lineHeight).toBe('28px')
      await expect(text.color).toBe(INK)
      await expect(text.maxWidth).toBe('576px')
    }
    const firstRow = rows[0]
    if (firstRow) {
      await expect(box(intro.querySelector('p') as HTMLElement).left).toBe(
        box(firstRow.querySelector('p') as HTMLElement).left,
      )
    }
  }

  // Green only where it does a job: nothing is filled or inked in green 400,
  // and no type is heavier than 600.
  for (const node of everyNode(frame)) {
    const style = getComputedStyle(node)
    await expect(style.backgroundColor).not.toBe(GREEN_400)
    await expect(style.color).not.toBe(GREEN_400)
    await expect(Number(style.fontWeight)).toBeLessThanOrEqual(600)
  }
}

/** The essential storage the Cookie Policy lists last: what a tab keeps (FE-758). */
const SESSION_STORAGE_LINE = {
  en: 'Session storage: while a tab is open, Slashie remembers small things such as your last search and your place in a list. It is cleared when you close the tab.',
  zh_hk:
    'Session storage：分頁開啟期間，Slashie 會記住一些小事，例如你上次的搜尋和你在清單中的位置。關閉分頁後便會清除。',
}

/** The line closes the first section, and the page is dated the day it came. */
async function expectSessionStorageLine(
  canvasElement: HTMLElement,
  line: string,
  lastUpdated: string,
) {
  const { rows, hero } = parts(canvasElement)
  const essential = rows[0]?.querySelectorAll('p')
  await expect(essential).toHaveLength(4)
  await expect(essential?.[3]).toHaveTextContent(line)
  await expect(hero).toHaveTextContent(lastUpdated)
}

/** Short policy (Cookie Policy): the page in the frame, an intro and four sections. */
export const Default: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectFramedDocument(canvasElement, cookiesBag.en)
    await expectReadingColumn(canvasElement)
    await expectSessionStorageLine(
      canvasElement,
      SESSION_STORAGE_LINE.en,
      '25 December 2026',
    )
  },
}

/** Longest document (Terms of Service): sixteen hairline rows in one frame. */
export const TermsOfService: Story = {
  args: { document: termsBag.en },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectFramedDocument(canvasElement, termsBag.en)
    await expectReadingColumn(canvasElement)
    await expect(
      within(canvasElement).getAllByRole('heading', { level: 2 }),
    ).toHaveLength(16)
  },
}

/** Privacy Policy: sections with several paragraphs each. */
export const PrivacyPolicy: Story = {
  args: { document: privacyBag.en },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectFramedDocument(canvasElement, privacyBag.en)
    await expectReadingColumn(canvasElement)
  },
}

/**
 * Safety help page: two intro paragraphs and a section with an anchor id (the
 * app links to `#report`), which is the row, so it clears the site header
 * when it is scrolled to.
 */
export const SafetyGuidance: Story = {
  args: { document: safetyBag.en, column: 'support' },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    // The safety guide sits under "Support" in the footer, not "Legal".
    await expectFramedDocument(canvasElement, safetyBag.en, 'Support')
    await expectReadingColumn(canvasElement)
    const { rows, intro } = parts(canvasElement)
    await expect(intro?.querySelectorAll('p')).toHaveLength(2)
    const anchored = canvasElement.querySelector<HTMLElement>('#report')
    await expect(anchored).toBe(rows[2])
    await expect(
      within(anchored as HTMLElement).getByRole('heading', {
        level: 2,
        name: 'How to report',
      }),
    ).toBeVisible()
    // Clear of the site header (66px) and 16px; there is no page bar now.
    await expect(
      getComputedStyle(anchored as HTMLElement).scrollMarginTop,
    ).toBe('82px')
  },
}

/**
 * Traditional Chinese copy, with its own "last updated" label. The column is
 * 32em, so a line holds about 32 Chinese characters, a good measure for Chinese.
 */
export const TraditionalChinese: Story = {
  args: { document: cookiesBag.zh_hk },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectFramedDocument(canvasElement, cookiesBag.zh_hk)
    await expectSessionStorageLine(
      canvasElement,
      SESSION_STORAGE_LINE.zh_hk,
      '2026 年 12 月 25 日',
    )
    await expect(
      canvas.getByText(
        `${cookiesBag.zh_hk.lastUpdatedLabel}: ${cookiesBag.zh_hk.lastUpdated}`,
      ),
    ).toBeInTheDocument()
    // A line of Latin words holds more characters, so count the Chinese ones.
    const lines = bodyLines(canvasElement, isCjk)
    await expect(lines.length).toBeGreaterThan(0)
    await expect(Math.max(...lines)).toBeLessThanOrEqual(34)
  },
}

/** No `intro`: the first section follows the page's rule directly, with no hairline of its own. */
export const WithoutIntro: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: {
    document: {
      title: 'Community guidelines',
      description: 'How we expect members to behave.',
      lastUpdated: '1 October 2026',
      lastUpdatedLabel: 'Last updated',
      sections: [
        {
          heading: '1. Be respectful',
          body: ['Treat other members the way you would like to be treated.'],
        },
        {
          heading: '2. Keep it honest',
          body: [
            'Describe tasks and skills accurately so people can choose well.',
          ],
        },
      ],
    },
  },
  play: async ({ canvasElement, args }) => {
    await expectFramedDocument(canvasElement, args.document)
    const { intro, rows } = parts(canvasElement)
    await expect(intro).toBeNull()
    await expect(getComputedStyle(rows[0] as HTMLElement).borderTopWidth).toBe(
      '0px',
    )
    await expect(getComputedStyle(rows[1] as HTMLElement).borderTopWidth).toBe(
      '1px',
    )
  },
}

/** `lastUpdatedLabel` omitted: the layout falls back to "Last updated". */
export const DefaultUpdatedLabel: Story = {
  args: {
    document: {
      title: 'Acceptable use',
      description: 'What you can and cannot do on the service.',
      lastUpdated: '1 October 2026',
      intro: ['These rules apply to everything you post.'],
      sections: [
        {
          heading: '1. Prohibited content',
          body: ['Do not post anything unlawful, misleading, or abusive.'],
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Last updated: 1 October 2026'),
    ).toBeInTheDocument()
  },
}

/** Traditional Chinese chrome: the eyebrow is the footer's 法律 (and 支援 on the safety guide). */
export const EyebrowTraditionalChinese: Story = {
  args: { document: cookiesBag.zh_hk },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/cookies' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('法律')).toBeInTheDocument()
  },
}

/** Email addresses in the intro and body become mailto links, underlined at rest. */
export const EmailLinks: Story = {
  args: {
    document: {
      title: 'Contact us',
      description: 'Where to send questions.',
      lastUpdated: '1 October 2026',
      lastUpdatedLabel: 'Last updated',
      intro: ['Questions about this page? Write to hello@example.com.'],
      sections: [
        {
          heading: '1. Who to write to',
          body: [
            'Billing: billing@example.com. Safety concerns: safety@example.com, any time.',
          ],
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('link', { name: 'hello@example.com' }),
    ).toHaveAttribute('href', 'mailto:hello@example.com')
    // The three links are the emails.
    const links = canvas.getAllByRole('link')
    await expect(links).toHaveLength(3)
    // A link inside a sentence is told from the text by more than colour (WCAG
    // 1.4.1): green 800 on grey text is 1.1:1. Underlined at rest, same colour.
    for (const link of links) {
      const style = getComputedStyle(link)
      await expect(style.textDecorationLine).toBe('underline')
      await expect(style.color).toBe('rgb(5, 104, 63)')
    }
  },
}

/**
 * Tablet: no rails below `lg`, 93px under the policy, and each row
 * stacked, the heading over its text, in a column that is still 32em.
 */
export const Tablet: Story = {
  args: { document: termsBag.en },
  globals: { viewport: { value: 'tablet', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { rails, rules, policy, rows } = parts(canvasElement)
    await expect(getComputedStyle(rails).display).toBe('none')
    await expect(rules).toHaveLength(1)
    await expect(getComputedStyle(policy).paddingTop).toBe('0px')
    await expect(
      Number.parseFloat(getComputedStyle(policy).paddingBottom),
    ).toBeCloseTo(fluidAt(56, 128, window.innerWidth), 1)
    for (const row of rows) {
      const heading = within(row).getByRole('heading', { level: 2 })
      const first = row.querySelector('p') as HTMLElement
      await expect(box(first).top).toBeGreaterThanOrEqual(box(heading).bottom)
      await expect(box(first).left).toBe(box(heading).left)
      await expect(getComputedStyle(first).maxWidth).toBe('512px')
    }
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/**
 * Phone width (320px, the narrowest): one column in reading order, no rails,
 * 56px under the policy, the heading over its text, the text filling
 * the screen inside the page's 16px gutters (a phone holds fewer than 65
 * characters a line, as a phone must).
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { document: safetyBag.en },
  play: async ({ canvasElement }) => {
    const { rails, rules, policy, rows } = parts(canvasElement)
    await expect(getComputedStyle(rails).display).toBe('none')
    await expect(rules).toHaveLength(1)
    await expect(getComputedStyle(policy).paddingTop).toBe('0px')
    await expect(getComputedStyle(policy).paddingBottom).toBe('56px')
    for (const row of rows) {
      const heading = within(row).getByRole('heading', { level: 2 })
      const first = row.querySelector('p') as HTMLElement
      await expect(box(first).top).toBeGreaterThanOrEqual(box(heading).bottom)
      await expect(box(first).left).toBe(box(heading).left)
      await expect(box(first).left).toBeGreaterThanOrEqual(16)
      await expect(box(first).right).toBeLessThanOrEqual(
        canvasElement.clientWidth - 16,
      )
    }
    await expect(getComputedStyle(rows[1] as HTMLElement).paddingTop).toBe(
      '32px',
    )
    const root = canvasElement.ownerDocument.documentElement
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
  },
}

/** R1, R2, R5 (FE-493): the rows on the logo and menu lines (the h1 is centred, FE-557), the rails on the container edge from lg (32px outside the lines), the rules edge to edge at 390 (phone). */
export const PageLines390: Story = {
  ...viewportAt(390),
  args: { document: termsBag.en },
  play: async ({ canvasElement }) => {
    expectMarketingPage(canvasElement, 390, {
      header: false,
      centredTitle: true,
    })
  },
}

/** R1, R2, R5 (FE-493): the rows on the logo and menu lines (the h1 is centred, FE-557), the rails on the container edge from lg (32px outside the lines), the rules edge to edge at 1024 (tablet). */
export const PageLines1024: Story = {
  ...viewportAt(1024),
  args: { document: termsBag.en },
  play: async ({ canvasElement }) => {
    expectMarketingPage(canvasElement, 1024, {
      header: false,
      centredTitle: true,
    })
  },
}

/** R1, R2, R5 (FE-493): the rows on the logo and menu lines (the h1 is centred, FE-557), the rails on the container edge from lg (32px outside the lines), the rules edge to edge at 1366 (laptop). */
export const PageLines1366: Story = {
  ...viewportAt(1366),
  args: { document: termsBag.en },
  play: async ({ canvasElement }) => {
    expectMarketingPage(canvasElement, 1366, {
      header: false,
      centredTitle: true,
    })
  },
}

/** R1, R2, R5 (FE-493): the rows on the logo and menu lines (the h1 is centred, FE-557), the rails on the container edge from lg (32px outside the lines), the rules edge to edge at 1920 (wide desktop). */
export const PageLines1920: Story = {
  ...viewportAt(1920),
  args: { document: termsBag.en },
  play: async ({ canvasElement }) => {
    expectMarketingPage(canvasElement, 1920, {
      header: false,
      centredTitle: true,
    })
  },
}
