import { Box } from '@chakra-ui/react'
import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, waitFor, within } from 'storybook/test'

import {
  MarketingFrame,
  SectionRule,
} from '@/app/(marketing)/components/layout/MarketingFrame'
import messages from '@/app/(marketing)/i11n.json'
import { formatMessage } from '@/i18n/loadPageI11n'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { BentoSection } from '../bento/BentoSection'
import { expectExampleTag } from '../exampleTag.testing'
import { HeroSection } from '../hero/HeroSection'
import { PHONE_CROP_H, PHONE_DOCK_EXTRA } from '../phone/PhoneFrame'
import { LandingStory } from './LandingStory'
import { StoryTracker } from './StoryTracker'
import { setStoryStage } from './storyState'
import {
  CUSTOMER_STAGES,
  STEP_STAGES,
  type StepStage,
  WORKER_STAGES,
  stepDomId,
} from './storySteps'

const { hero, story, phone } = messages.en.landing
const { ctas } = messages.en.common

/** Story-only: any demo phone, whatever step it is named by. */
const anyDemoPhone = new RegExp(`^${phone.demoLabel}`)

/** Story-only: the name of the demo phone showing `step`. */
function demoPhoneName(step: StepStage): string {
  return formatMessage(phone.demoStepLabel, { step: story.index[step] })
}

/**
 * Story-only: the page around the story, as `home/page.tsx` builds it but
 * without the WebGL scene: the fixed white page behind, the story above it in
 * the marketing frame (rails from `lg`), a screen of space for the sections
 * under it (so its last steps can come to rest where a link lands them), and
 * the tracker that publishes the active step.
 */
const withLandingPage: Decorator = (Story) => (
  <Box position="relative" isolation="isolate">
    <Box
      position="fixed"
      inset={0}
      zIndex={0}
      pointerEvents="none"
      bg="bg.surface"
      aria-hidden
    />
    <Box position="relative" zIndex={1}>
      <MarketingFrame>
        <Story />
        <Box h="100vh" aria-hidden />
      </MarketingFrame>
    </Box>
    <StoryTracker />
  </Box>
)

/**
 * Story-only: the block that marks one step of the story in the page. A step's
 * row (an `li`) wins over its act's head, which carries the first step's stage.
 */
function getStep(canvasElement: HTMLElement, stage: string): HTMLElement {
  const step =
    canvasElement.querySelector<HTMLElement>(
      `li[data-story-stage="${stage}"]`,
    ) ??
    canvasElement.querySelector<HTMLElement>(`[data-story-stage="${stage}"]`)
  if (!step) throw new Error(`Story step "${stage}" not found`)
  return step
}

/**
 * Story-only: the colour a semantic token resolves to, read off a probe
 * element, so the stories compare with the tokens and not with hex values.
 */
function tokenColor(host: HTMLElement, token: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(--chakra-colors-${token.replace('.', '-')})`
  host.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

/** Story-only: the drawn phone in a well (`PhoneCrop`), inline or docked. */
function deviceIn(well: HTMLElement): Element {
  const device = well.querySelector('[data-phone-crop]')
  if (!device) throw new Error('The cropped phone is missing')
  return device
}

/** Story-only: the numbers beside the steps, in page order. */
function stepNumbers(canvasElement: HTMLElement): (string | null)[] {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-step-number]'),
  ].map((number) => number.textContent)
}

/** Story-only: the section index, whose active link follows the tracker. */
function getIndex(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('navigation', {
    name: story.index.label,
  })
}

const meta = {
  title: 'Marketing/Landing/LandingStory',
  component: LandingStory,
  parameters: { layout: 'fullscreen' },
  args: {
    hero: (
      <HeroSection
        copy={hero}
        ctas={{ postTask: ctas.postTask, browseTasks: ctas.browseTasks }}
      />
    ),
    story,
    phone,
  },
  decorators: [withLandingPage],
  // Each story starts at the hero, like a fresh page load.
  beforeEach: () => {
    setStoryStage('hero')
    return () => setStoryStage('hero')
  },
} satisfies Meta<typeof LandingStory>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Desktop (lg and up): the section index on the left, the steps as hairline
 * rows beside it and one pinned phone on the right that follows them.
 */
export const Desktop: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const index = getIndex(canvasElement)
    const firstStep = getStep(canvasElement, 'chat')
    const phoneColumn = canvasElement.querySelector<HTMLElement>(
      '[data-phone-column]',
    )
    if (!phoneColumn) throw new Error('The phone column is missing')
    // Index, steps, phone: left to right.
    const indexRect = index.getBoundingClientRect()
    const stepRect = firstStep.getBoundingClientRect()
    const phoneRect = phoneColumn.getBoundingClientRect()
    await expect(indexRect.right).toBeLessThanOrEqual(stepRect.left)
    await expect(stepRect.right).toBeLessThanOrEqual(phoneRect.left)
    // The index and the phone both stick (plain CSS, no scroll script).
    await expect(getComputedStyle(index).position).toBe('sticky')
    const pinned = phoneColumn.firstElementChild as HTMLElement
    await expect(getComputedStyle(pinned).position).toBe('sticky')
    // The page has the one pinned phone; the inline ones are hidden.
    const phones = within(canvasElement).getAllByRole('figure', {
      name: anyDemoPhone,
    })
    await expect(phones).toHaveLength(1)
    // Every ordered list here (the index and the two acts' steps) has
    // `list-style: none`, which drops the list in Safari with VoiceOver, so each
    // states its role.
    const lists = [...canvasElement.querySelectorAll('ol')]
    await expect(lists).toHaveLength(3)
    for (const list of lists) await expect(list).toHaveAttribute('role', 'list')
    const [pinnedPhone] = phones as [HTMLElement]
    await expectExampleTag(pinnedPhone, pinnedPhone, phone.exampleTag)
    // At the top of the page the phone is on the first step already: nothing
    // else is on it as it comes into view.
    await expect(pinnedPhone).toHaveAccessibleName(demoPhoneName('chat'))
  },
}

/**
 * Desktop: the steps are hairline rows, 240px tall with 72px under their
 * text. The number is Geist Mono 12 in `text.subtle` (never green), the title
 * 18/500 and the body 14 in `text.muted`. The customer act counts on from the
 * cells above it (04, 05); the worker act starts at 01.
 */
export const DesktopHairlineRows: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const row = getStep(canvasElement, 'review')
    await expect(row.tagName).toBe('LI')
    const rowStyle = getComputedStyle(row)
    await expect(Math.round(row.getBoundingClientRect().height)).toBe(240)
    await expect(rowStyle.paddingBottom).toBe('72px')
    await expect(rowStyle.borderTopWidth).toBe('1px')
    await expect(rowStyle.borderTopColor).toBe(
      tokenColor(canvasElement, 'border.default'),
    )
    const title = within(row).getByRole('heading', {
      level: 3,
      name: story.customer.steps.review.title,
    })
    await expect(getComputedStyle(title).fontSize).toBe('18px')
    await expect(getComputedStyle(title).fontWeight).toBe('500')
    const body = within(row).getByText(story.customer.steps.review.body)
    await expect(getComputedStyle(body).fontSize).toBe('14px')
    await expect(getComputedStyle(body).color).toBe(
      tokenColor(canvasElement, 'text.muted'),
    )
    await expect(stepNumbers(canvasElement)).toEqual([
      '04',
      '05',
      '01',
      '02',
      '03',
    ])
    const number = within(row).getByText('05')
    const numberStyle = getComputedStyle(number)
    await expect(numberStyle.fontSize).toBe('12px')
    await expect(numberStyle.fontFamily).toContain('Geist Mono')
    await expect(numberStyle.color).toBe(
      tokenColor(canvasElement, 'text.subtle'),
    )
    // The act heads: eyebrow, then the heading, and the worker's below.
    await expect(
      within(canvasElement).getByRole('heading', {
        level: 2,
        name: story.worker.heading,
      }),
    ).toBeInTheDocument()
    await expect(
      within(canvasElement).getByText(story.customer.eyebrow),
    ).toBeInTheDocument()
  },
}

/**
 * Desktop, scrolled to the chat step (the story's first, after the cells'
 * Hire): the pinned phone plays the thread, which opens on the accepted quote,
 * and the index marks the step.
 */
export const DesktopChatStep: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    // As the index's link lands it: the row's top just above mid-screen.
    getStep(canvasElement, 'chat').scrollIntoView()
    // Only the pinned phone is exposed on desktop; the inline ones are hidden.
    const pinnedPhone = within(canvasElement).getByRole('figure', {
      name: anyDemoPhone,
    })
    await expect(pinnedPhone).toHaveAccessibleName(demoPhoneName('chat'))
    // It plays: the accepted line, held back until the phone is on screen, comes in.
    await waitFor(
      () =>
        expect(
          pinnedPhone.querySelector<HTMLElement>('[data-chat-accepted]')?.style
            .opacity,
        ).toBe('1'),
      { timeout: 5000 },
    )
    // The step says people message once a quote is accepted, and is number 04.
    const chatRow = getStep(canvasElement, 'chat')
    await expect(
      within(chatRow).getByRole('heading', {
        level: 3,
        name: story.customer.steps.chat.title,
      }),
    ).toBeInTheDocument()
    await expect(within(chatRow).getByText('04')).toBeInTheDocument()
    await expect(chatRow.previousElementSibling).toBeNull()
    // The index is driven by the same tracker: the chat step is the current one.
    const chat = within(getIndex(canvasElement)).getByRole('link', {
      name: story.index.chat,
    })
    await waitFor(() => expect(chat).toHaveAttribute('aria-current'), {
      timeout: 5000,
    })
    await expect(
      getIndex(canvasElement).querySelectorAll('[aria-current]'),
    ).toHaveLength(1)
    // The label fades to ink, so wait for the fade to end. The token is read
    // first: it adds an element, which would set `waitFor` off again for ever.
    const ink = tokenColor(canvasElement, 'text.default')
    await waitFor(() => expect(getComputedStyle(chat).color).toBe(ink))
  },
}

/** Desktop, scrolled into the worker act: its quote step is current and the phone shows the quote form. */
export const DesktopWorkerAct: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    // As the index's link lands it: the row's top just above mid-screen.
    getStep(canvasElement, 'workerQuote').scrollIntoView()
    const link = within(getIndex(canvasElement)).getByRole('link', {
      name: story.index.workerQuote,
    })
    await waitFor(() => expect(link).toHaveAttribute('aria-current'), {
      timeout: 5000,
    })
    const pinnedPhone = within(canvasElement).getByRole('figure', {
      name: anyDemoPhone,
    })
    await waitFor(
      () =>
        expect(
          within(pinnedPhone).getByText(phone.worker.flow.header),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    )
  },
}

/**
 * Desktop, scrolled to the last step: the story runs on under its last row, so
 * the phone is still pinned mid-screen, not pushed up by the end of its column.
 */
export const DesktopLastStep: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    // As the index's link lands it: the row's top just above mid-screen.
    getStep(canvasElement, 'workerProfile').scrollIntoView()
    const pinnedPhone = within(canvasElement).getByRole('figure', {
      name: anyDemoPhone,
    })
    await waitFor(
      () =>
        expect(pinnedPhone).toHaveAccessibleName(
          demoPhoneName('workerProfile'),
        ),
      { timeout: 5000 },
    )
    // Centred: as much of the screen above the phone as below it.
    const { top, bottom } = pinnedPhone.getBoundingClientRect()
    await expect(
      Math.abs(top - (window.innerHeight - bottom)),
    ).toBeLessThanOrEqual(1)
  },
}

/** Story-only: sets what `(prefers-reduced-motion: reduce)` reports until cleanup. */
function emulateReducedMotion(matches: boolean) {
  const original = window.matchMedia
  window.matchMedia = (query: string) => {
    const list = original.call(window, query)
    if (!/prefers-reduced-motion:\s*reduce/.test(query)) return list
    return new Proxy(list, {
      get(target, prop) {
        if (prop === 'matches') return matches
        const value = Reflect.get(target, prop)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }
  return () => {
    window.matchMedia = original
  }
}

/** Story-only: the sideways acts on a phone (`StoryRail`), in page order. */
function getRails(canvasElement: HTMLElement): HTMLElement[] {
  return [...canvasElement.querySelectorAll<HTMLElement>('[data-story-rail]')]
}

/**
 * Story-only: follows the index link to `step` the way the browser does (its
 * target scrolled to the top, under the page's scroll padding), without
 * changing the test frame's own address.
 */
async function followIndexLink(canvasElement: HTMLElement, step: StepStage) {
  const link = within(getIndex(canvasElement)).getByRole('link', {
    name: story.index[step],
  })
  const id = link.getAttribute('href')?.replace(/^#/, '') ?? ''
  await expect(id).toBe(stepDomId(step))
  const target = canvasElement.ownerDocument.getElementById(id)
  if (!target) throw new Error(`No link target for ${step}`)
  target.scrollIntoView({ block: 'start', behavior: 'instant' })
}

/** Story-only: the title of the card in place in a sideways act. */
function cardInPlace(rail: HTMLElement): string | null | undefined {
  return rail.querySelector('[aria-current="step"] h3')?.textContent
}

/**
 * Phone width (below md): each act plays sideways. Its steps are cards in one
 * row and one demo phone is docked at the screen's foot, named by the step in
 * place; the section index is a row that sticks under the header, and every
 * step keeps a link target. A link lands its step's card in place, and the
 * phone follows.
 */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  beforeEach: () => emulateReducedMotion(false),
  play: async ({ canvasElement }) => {
    const index = getIndex(canvasElement)
    await expect(getComputedStyle(index).position).toBe('sticky')
    const rails = await waitFor(() => {
      const found = getRails(canvasElement)
      expect(found).toHaveLength(2)
      return found
    })
    const [customers, workers] = rails as [HTMLElement, HTMLElement]
    // One docked phone per act, at the docked height, named by its first step.
    const phones = within(canvasElement).getAllByRole('figure', {
      name: anyDemoPhone,
    })
    await expect(phones).toHaveLength(2)
    await expect(customers).toContainElement(phones[0] as HTMLElement)
    await expect(workers).toContainElement(phones[1] as HTMLElement)
    for (const figure of phones) {
      await expect(Math.round(figure.getBoundingClientRect().height)).toBe(
        PHONE_CROP_H + PHONE_DOCK_EXTRA,
      )
    }
    await expect(phones[0]).toHaveAccessibleName(demoPhoneName('chat'))
    // The steps are cards in one row, in the story's order.
    const cards = within(customers).getAllByRole('listitem')
    await expect(cards).toHaveLength(CUSTOMER_STAGES.length)
    const [first, second] = cards as [HTMLElement, HTMLElement]
    await expect(second.getBoundingClientRect().top).toBe(
      first.getBoundingClientRect().top,
    )
    await expect(second.getBoundingClientRect().left).toBeGreaterThan(
      first.getBoundingClientRect().right,
    )
    // The cards count on from the cells: 04 and 05, then the worker's own.
    await expect(stepNumbers(canvasElement)).toEqual([
      '04',
      '05',
      '01',
      '02',
      '03',
    ])
    // Every step keeps a link target, in the act it belongs to.
    for (const stage of CUSTOMER_STAGES) {
      await expect(
        customers.querySelector(`#${stepDomId(stage)}`),
      ).not.toBeNull()
    }
    for (const stage of WORKER_STAGES) {
      await expect(workers.querySelector(`#${stepDomId(stage)}`)).not.toBeNull()
    }
    // A link lands its step's card in place, and the phone shows that step.
    await followIndexLink(canvasElement, 'review')
    await waitFor(
      () =>
        expect(cardInPlace(customers)).toBe(story.customer.steps.review.title),
      { timeout: 4000 },
    )
    await waitFor(() =>
      expect(
        within(customers).getByRole('figure', { name: anyDemoPhone }),
      ).toHaveAccessibleName(demoPhoneName('review')),
    )
    // Each act's phone is tagged, whichever step it shows.
    for (const docked of phones) {
      await expectExampleTag(docked, deviceIn(docked), phone.exampleTag)
    }
  },
}

/**
 * A short phone (360 x 720: a common phone with the browser's bars away): the
 * act is laid out tighter, so the button the hint names is whole above the
 * docked phone's fade.
 */
export const PhoneShortScreen: Story = {
  ...viewportAt(360, 720),
  beforeEach: () => emulateReducedMotion(false),
  play: async ({ canvasElement }) => {
    const customers = await waitFor(() => {
      const [rail] = getRails(canvasElement)
      expect(rail).toBeDefined()
      return rail as HTMLElement
    })
    await followIndexLink(canvasElement, 'chat')
    const hint = formatMessage(story.tapHint, { button: phone.chat.send })
    await expect(within(customers).getByText(hint)).toBeVisible()
    const button = await within(customers).findByRole('button', {
      name: phone.chat.sendLabel,
    })
    const foot = canvasElement.ownerDocument.documentElement.clientHeight
    await waitFor(() =>
      expect(button.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        foot - PHONE_DOCK_EXTRA / 2,
      ),
    )
    // The head and the card are whole over the phone.
    const heading = within(customers).getByRole('heading', { level: 2 })
    await expect(getComputedStyle(heading).fontSize).toBe('24px')
    const card = customers.querySelector('[aria-current="step"]')
    await expect(card?.getBoundingClientRect().bottom).toBeLessThan(
      within(customers)
        .getByRole('figure', { name: anyDemoPhone })
        .getBoundingClientRect().top,
    )
  },
}

/**
 * A very short phone (320 x 568): the docked phone's button cannot be on the
 * screen, so the hint that asks for a tap on it goes.
 */
export const PhoneShortestScreen: Story = {
  ...viewportAt(320, 568),
  beforeEach: () => emulateReducedMotion(false),
  play: async ({ canvasElement }) => {
    const customers = await waitFor(() => {
      const [rail] = getRails(canvasElement)
      expect(rail).toBeDefined()
      return rail as HTMLElement
    })
    const hint = formatMessage(story.tapHint, { button: phone.chat.send })
    await expect(within(customers).getByText(hint)).not.toBeVisible()
    await expect(
      within(customers).getByText(story.customer.steps.chat.body),
    ).toBeVisible()
  },
}

/**
 * Phone width with reduced motion (and every tablet): no sideways acts. Each step carries its own
 * inline phone (the top of a phone in a 340px well, named by its step) in one
 * column, and the section index is a row that sticks under the header.
 */
export const PhoneReducedMotion: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  beforeEach: () => emulateReducedMotion(true),
  play: async ({ canvasElement }) => {
    const index = getIndex(canvasElement)
    await expect(getComputedStyle(index).position).toBe('sticky')
    await expect(getRails(canvasElement)).toHaveLength(0)
    // One inline phone per step, each inside its step's row.
    const phones = within(canvasElement).getAllByRole('figure', {
      name: anyDemoPhone,
    })
    await expect(phones).toHaveLength(STEP_STAGES.length)
    for (const figure of phones) {
      await expect(figure.closest('li[data-story-stage]')).not.toBeNull()
      await expect(Math.round(figure.getBoundingClientRect().height)).toBe(
        PHONE_CROP_H,
      )
    }
    // Each is named by its step, in the story's order.
    await expect(
      phones.map((figure) => figure.getAttribute('aria-label')),
    ).toEqual(STEP_STAGES.map(demoPhoneName))
    // The index comes before the steps.
    const [firstPhone] = phones
    await expect(
      index.compareDocumentPosition(firstPhone as HTMLElement) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    // Every one of them is tagged.
    for (const figure of phones) {
      await expectExampleTag(figure, deviceIn(figure), phone.exampleTag)
    }
  },
}

/**
 * Below lg the index is a row right above the first act's head: the head keeps
 * 32px under the row's closing hairline, like every other head has room, rather
 * than touching it.
 */
async function expectRoomUnderTheIndex(canvasElement: HTMLElement) {
  const index = getIndex(canvasElement).getBoundingClientRect()
  const eyebrow = within(canvasElement).getByText(story.customer.eyebrow)
  const gap = eyebrow.getBoundingClientRect().top - index.bottom
  await expect(gap).toBeGreaterThanOrEqual(32)
}

/** Phone width: the first act's head has room under the index row. */
export const PhoneRoomUnderTheIndex: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: ({ canvasElement }) => expectRoomUnderTheIndex(canvasElement),
}

/** Tablet width (below lg): the same room, where the row used to sit 9px above the head. */
export const TabletRoomUnderTheIndex: Story = {
  globals: { viewport: { value: 'tablet', isRotated: false } },
  play: ({ canvasElement }) => expectRoomUnderTheIndex(canvasElement),
}

/**
 * Phone width, at the last worker step: the docked phone shows the profile and
 * plays it (its first part's entrance runs).
 */
export const PhoneProfileStep: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  beforeEach: () => emulateReducedMotion(false),
  play: async ({ canvasElement }) => {
    const workers = await waitFor(() => {
      const rail = getRails(canvasElement)[1]
      expect(rail).toBeDefined()
      return rail as HTMLElement
    })
    await followIndexLink(canvasElement, 'workerProfile')
    const docked = await waitFor(
      () =>
        within(workers).getByRole('figure', {
          name: demoPhoneName('workerProfile'),
        }),
      { timeout: 4000 },
    )
    // Nothing of it is still held back.
    await waitFor(
      () => {
        const held = [
          ...docked.querySelectorAll<HTMLElement>('[style*="opacity"]'),
        ].filter((node) => node.style.opacity === '0')
        expect(docked.textContent).toContain(phone.profile.reviewsTitle)
        expect(held).toHaveLength(0)
      },
      { timeout: 4000 },
    )
  },
}

/**
 * Story-only: the bento between section rules, as `home/page.tsx` passes it
 * to the story.
 */
const showcase = (
  <>
    <SectionRule />
    <BentoSection steps={story.customer.steps} phone={phone} />
    <SectionRule />
  </>
)

/** Whether `a` comes before `b` in the document. */
function isBefore(a: Element, b: Element): boolean {
  return Boolean(
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}

/** Story-only: the bento, which every showcase story needs. */
function getShowcase(canvasElement: HTMLElement): { bento: Element } {
  const bento = canvasElement.querySelector('[data-bento]')
  if (!bento) throw new Error('The bento is missing')
  return { bento }
}

/** Story-only: what a link to `#how-it-works` (the footer's) lands on. */
function howItWorks(canvasElement: HTMLElement): Element {
  const section = canvasElement.querySelector('#how-it-works')
  if (!section) throw new Error('The how-it-works section is missing')
  return section
}

/**
 * Desktop with the showcase: the hero, the bento between rules, then the
 * story. Each of the customer's five steps is told once, counted across the
 * two, and "How it works" lands on the first of them.
 */
export const DesktopWithShowcase: Story = {
  args: { showcase },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const { bento } = getShowcase(canvasElement)
    await expect(isBefore(getStep(canvasElement, 'hero'), bento)).toBe(true)
    await expect(isBefore(bento, getStep(canvasElement, 'chat'))).toBe(true)
    await expect(stepNumbers(canvasElement)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '01',
      '02',
      '03',
    ])
    for (const step of Object.values(story.customer.steps)) {
      await expect(
        within(canvasElement).getAllByRole('heading', { name: step.title }),
      ).toHaveLength(1)
    }
    // From lg the acts start a section's padding under the bento's rule.
    await expect(
      Math.round(
        getIndex(canvasElement).getBoundingClientRect().top -
          bento.getBoundingClientRect().bottom,
      ),
    ).toBeGreaterThanOrEqual(96)
    const section = howItWorks(canvasElement)
    await expect(section).toContainElement(bento as HTMLElement)
    await expect(
      bento.getBoundingClientRect().top - section.getBoundingClientRect().top,
    ).toBeLessThanOrEqual(1)
    // A rule on each side of the bento.
    await expect(bento.previousElementSibling).toHaveAttribute(
      'data-section-rule',
    )
    await expect(bento.nextElementSibling).toHaveAttribute('data-section-rule')
  },
}

/**
 * Phone width with the showcase: the hero, the bento, then how it
 * works: the index row, then the sideways acts, the first act's phone in it.
 */
export const PhoneWithShowcase: Story = {
  args: { showcase },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  beforeEach: () => emulateReducedMotion(false),
  play: async ({ canvasElement }) => {
    const { bento } = getShowcase(canvasElement)
    const customers = await waitFor(() => {
      const [rail] = getRails(canvasElement)
      expect(rail).toBeDefined()
      return rail as HTMLElement
    })
    const [firstPhone] = within(canvasElement).getAllByRole('figure', {
      name: anyDemoPhone,
    })
    await expect(isBefore(bento, getIndex(canvasElement))).toBe(true)
    await expect(isBefore(getIndex(canvasElement), customers)).toBe(true)
    // The index row starts right under the bento's rule, with no white between.
    const rule = bento.nextElementSibling as HTMLElement
    await expect(
      Math.abs(
        getIndex(canvasElement).getBoundingClientRect().top -
          rule.getBoundingClientRect().bottom,
      ),
    ).toBeLessThanOrEqual(1)
    // The first phone is the first act's: nothing sits between the bento and the steps.
    await expect(customers).toContainElement(firstPhone as HTMLElement)
  },
}
