import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { LuCheck } from 'react-icons/lu'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  expectStepColumn,
  expectStepFlowHeader,
  stepFlowCardRulesAt,
} from '@/app/(stepflow)/stepFlowPageRules.testing'
import {
  desktop1280,
  expectNoBarLine,
  expectStepFlowFrame,
  expectWidth,
  phone390,
  phone390Keyboard,
  stepFlowOf,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { FormField } from '../FormField'
import { gapBelow, heightOf } from '../FormField/formGap.testing'
import { FormSection } from '../FormSection'
import { FormStack } from '../FormStack'
import { Input } from '../Input/Input'
import { Textarea } from '../Textarea/Textarea'
import { controlsUnderBar } from '../focusClearance.testing'
import {
  StepFlowActions,
  StepFlowHeader,
  StepFlowHeading,
  StepFlowLayout,
  StepFlowProgress,
} from './StepFlowLayout'
import { STEP_FLOW_BAR_RULE } from './stepFlowBar'

/**
 * SDL StepFlowLayout: the shared shell for step flows (worker profile setup,
 * task creation) and one-screen forms (send a quote, leave a review). Desktop (lg+) renders a stepper
 * rail + raised step panel (+ optional context aside); mobile renders the
 * progress strip, a scrollable step body, and a sticky action bar. Step
 * state/validation stay in each flow, the layout owns structure only.
 */
const meta = {
  title: 'UI/StepFlowLayout',
  component: StepFlowLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    banner: { control: false, table: { disable: true } },
    header: { control: false, table: { disable: true } },
    stepper: { control: false, table: { disable: true } },
    aside: { control: false, table: { disable: true } },
    mobileTop: { control: false, table: { disable: true } },
    progress: { control: false, table: { disable: true } },
    actions: { control: false },
    title: { control: 'text' },
    description: { control: 'text' },
    errorText: { control: 'text' },
  },
} satisfies Meta<typeof StepFlowLayout>

export default meta
type Story = StoryObj<typeof meta>

/** Demo stepper rail (real flows bind theirs to a steps config + context). */
function DemoStepper({ activeIndex }: { activeIndex: number }) {
  const steps = [
    'Profile details',
    'Skills & services',
    'Service area',
    'Portfolio',
    'Review & submit',
  ]
  return (
    <Stack gap={1}>
      {steps.map((label, index) => {
        const done = index < activeIndex
        const active = index === activeIndex
        return (
          <HStack
            key={label}
            gap={3}
            px={3}
            py={2.5}
            borderRadius="lg"
            bg={active ? 'status.success.soft' : 'transparent'}
          >
            <Box
              boxSize="24px"
              borderRadius="full"
              display="flex"
              alignItems="center"
              justifyContent="center"
              fontSize="xs"
              fontWeight={500}
              bg={done ? 'action.primary' : active ? 'bg.surface' : 'bg.subtle'}
              color={done ? 'text.onGreen' : 'text.muted'}
              borderWidth={done ? 0 : '1px'}
              borderColor={active ? 'status.success.solid' : 'border.default'}
              flexShrink={0}
            >
              {done ? <LuCheck size={13} strokeWidth={3} /> : index + 1}
            </Box>
            <Text
              fontSize="sm"
              fontWeight={600}
              color={active ? 'status.success.fg' : 'text.muted'}
            >
              {label}
            </Text>
          </HStack>
        )
      })}
    </Stack>
  )
}

/** Demo context aside (the quote flow shows the task being quoted). */
function DemoAside() {
  return (
    <Stack
      gap={3}
      p={5}
      bg="bg.surface"
      borderRadius="2xl"
      borderWidth="1px"
      borderColor="border.default"
      boxShadow="e1"
      h="fit-content"
    >
      <Text fontSize="xs" fontWeight={500} color="text.muted">
        YOU ARE QUOTING ON
      </Text>
      <Text fontWeight={500}>Mount bookshelf on living room wall</Text>
      <Text fontSize="sm" color="text.muted">
        Westminster, London · Budget £120
      </Text>
    </Stack>
  )
}

const demoFields = (
  <Stack gap={5} maxW="lg">
    <FormField label="Total price" helperText="The customer pays you directly.">
      <Input placeholder="£ 0" inputMode="decimal" />
    </FormField>
    <FormField label="Message" helperText="Introduce yourself and your plan.">
      <Textarea placeholder="I can do this Saturday morning with my own tools…" />
    </FormField>
  </Stack>
)

/** The flow header every step flow uses. */
const demoHeader = (
  <StepFlowHeader
    title="Send a quote"
    exitHref="/tasks/demo"
    closeLabel="Close"
  />
)

/** Demo full-width strip above everything (the email verification banner). */
const demoBanner = (
  <Box
    bg="status.warning.soft"
    color="status.warning.fg"
    px={4}
    py={2.5}
    fontSize="sm"
    fontWeight={600}
    textAlign="center"
  >
    Verify your email to send quotes. We sent a link to sam@example.com.
  </Box>
)

/** Demo mobile-only context region (the task being quoted). */
const demoMobileTop = (
  <Box
    bg="bg.surface"
    px={4}
    py={3}
    borderBottomWidth="1px"
    borderColor="border.default"
  >
    <Text fontSize="xs" fontWeight={500} color="text.muted">
      YOU ARE QUOTING ON
    </Text>
    <Text fontSize="sm" fontWeight={500}>
      Mount bookshelf on living room wall
    </Text>
    <Text fontSize="xs" color="text.muted">
      Westminster, London · Budget £120
    </Text>
  </Box>
)

/** Enough fields that the step overflows and has to scroll. */
const longFields = (
  <Stack gap={5} maxW="lg">
    {[
      'Total price',
      'Call-out fee',
      'Materials',
      'Parts supplier',
      'Earliest start',
      'Access notes',
    ].map((label) => (
      <FormField key={label} label={label}>
        <Input placeholder="Add details" />
      </FormField>
    ))}
    <FormField label="Message" helperText="Introduce yourself and your plan.">
      <Textarea placeholder="I can do this Saturday morning with my own tools…" />
    </FormField>
  </Stack>
)

/** Three columns: stepper rail, step panel and context aside (quote flow). */
export const WithAside: Story = {
  args: {
    title: 'Your price',
    description:
      'Quote the total for the whole job. The customer compares quotes side by side.',
    stepper: <DemoStepper activeIndex={1} />,
    aside: <DemoAside />,
    progress: (
      <StepFlowProgress
        value={40}
        label="Step 2 of 5 · Your price"
        trackLabel="Quote progress"
      />
    ),
    actions: {
      showBack: true,
      continueLabel: 'Continue',
      onBack: () => {},
      onContinue: () => {},
    },
    children: demoFields,
  },
}

/** Two-column shape: stepper rail + step panel (worker setup). */
export const TwoColumn: Story = {
  args: {
    title: 'Profile details',
    description: 'Tell customers who you are and what you do.',
    stepper: <DemoStepper activeIndex={0} />,
    progress: (
      <StepFlowProgress
        value={10}
        label="Step 1 of 5 · Profile details"
        trackLabel="Worker setup progress"
      />
    ),
    actions: { continueLabel: 'Continue', onContinue: () => {} },
    children: demoFields,
  },
}

/** Save/submit error surfaced above the step content. */
export const WithError: Story = {
  args: {
    ...TwoColumn.args,
    errorText: 'Could not save your changes. Check your connection and retry.',
  },
}

/** Final step: continue becomes the submit action (no trailing arrow). */
export const FinalStep: Story = {
  args: {
    title: 'Review & submit',
    description: 'Check everything looks right before you start quoting.',
    stepper: <DemoStepper activeIndex={4} />,
    progress: (
      <StepFlowProgress
        value={95}
        label="Step 5 of 5 · Review & submit"
        trackLabel="Worker setup progress"
      />
    ),
    actions: {
      showBack: true,
      continueLabel: 'Start quoting',
      isFinal: true,
      continueLoading: false,
      onBack: () => {},
      onContinue: () => {},
    },
    children: (
      <Stack gap={3} maxW="lg">
        <Text fontSize="sm" color="text.muted">
          Name, skills, service area, and portfolio all set. Submitting takes
          you straight to nearby tasks.
        </Text>
      </Stack>
    ),
  },
}

/** Flow header: Close (a link), the logo and the flow's name above the stepper rail and panel. */
export const WithHeader: Story = {
  args: { ...TwoColumn.args },
  render: (args) => <StepFlowLayout {...args} header={demoHeader} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: 'Close' })).toHaveAttribute(
      'href',
      '/tasks/demo',
    )
    await expect(canvas.getByText('Send a quote')).toBeVisible()
  },
}

/**
 * The header on the brand wave (FE-673, Post a task): the ink surface with the
 * dark bands along its foot, the logo and the flow's name in white, and Close
 * as a white circle. No rule under it.
 */
export const WithWaveHeader: Story = {
  args: { ...TwoColumn.args },
  render: (args) => (
    <StepFlowLayout
      {...args}
      header={
        <StepFlowHeader
          tone="wave"
          title="Post a task"
          exitHref="/tasks/demo"
          closeLabel="Close"
        />
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const name = canvas.getByText('Post a task')
    await expect(name).toBeVisible()
    await expect(getComputedStyle(name).color).toBe('rgb(255, 255, 255)')
    const header = canvasElement.querySelector('header') as HTMLElement
    await expect(header).toHaveAttribute('data-tone', 'wave')
    await expect(getComputedStyle(header).borderBottomWidth).toBe('0px')
    await expect(header.querySelectorAll('[data-band]')).toHaveLength(5)
    // Close is still a link, on a white circle.
    const close = canvas.getByRole('link', { name: 'Close' })
    await expect(close).toHaveAttribute('href', '/tasks/demo')
    await expect(getComputedStyle(close).backgroundColor).toBe(
      'rgb(255, 255, 255)',
    )
    // The name is drawn over the bands, never under them.
    const row = name.parentElement as HTMLElement
    await expect(getComputedStyle(row).zIndex).toBe('1')
  },
}

/** Phones: the header drops the logo so the flow's name fits beside Close. */
export const MobileWithHeader: Story = {
  args: { ...TwoColumn.args },
  globals: { viewport: { value: 'mobile1' } },
  render: (args) => <StepFlowLayout {...args} header={demoHeader} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Send a quote')).toBeVisible()
    await expect(canvasElement.querySelector('header img')).not.toBeVisible()
  },
}

/** Banner: a full-width strip above the header (email verification). */
export const WithBanner: Story = {
  args: { ...TwoColumn.args },
  render: (args) => (
    <StepFlowLayout {...args} header={demoHeader} banner={demoBanner} />
  ),
}

/** Continue loading: the primary action spins while the step saves. */
export const ContinueLoading: Story = {
  args: {
    ...WithAside.args,
    actions: {
      showBack: true,
      continueLabel: 'Continue',
      continueLoading: true,
      onBack: () => {},
      onContinue: () => {},
    },
  },
}

/** Title only: no supporting description under the step heading. */
export const TitleOnly: Story = {
  args: { ...TwoColumn.args, description: undefined },
}

/** Custom labels: Back and Continue are renamed for the step. */
export const CustomActionLabels: Story = {
  args: {
    ...WithAside.args,
    actions: {
      showBack: true,
      backLabel: 'Previous step',
      continueLabel: 'Save and continue',
      onBack: () => {},
      onContinue: () => {},
    },
  },
}

/** Long content: the panel grows and the page scrolls to the action bar. */
export const LongContent: Story = {
  args: { ...WithAside.args, children: longFields },
}

/** A three-step flow whose fields are one component keeping what was typed. */
function SlidingFlow() {
  const [step, setStep] = useState(0)
  const [note, setNote] = useState('')
  return (
    <StepFlowLayout
      stepper={<DemoStepper activeIndex={step} />}
      title={`Step ${step + 1} of 3`}
      description="Continue and Back slide the step in from the side you are heading to."
      stepIndex={step}
      actions={{
        showBack: step > 0,
        backLabel: 'Back',
        continueLabel: 'Continue',
        onBack: () => setStep((at) => Math.max(0, at - 1)),
        onContinue: () => setStep((at) => Math.min(2, at + 1)),
      }}
    >
      <FormField label="A note kept across the steps">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
    </StepFlowLayout>
  )
}

/**
 * Steps arrive from the side you are heading to (Ryan 22 Nov): Continue from
 * the right, Back from the left, 200ms. Nothing moves on arrival, and the
 * step is animated in place, so what was typed is still there.
 */
export const StepsSlideTheWayYouGo: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...TwoColumn.args },
  render: () => <SlidingFlow />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = await canvas.findByLabelText('A note kept across the steps')
    await userEvent.type(field, 'kept')
    // On arrival nothing is marked as sliding.
    await expect(canvasElement.querySelector('[data-step-in]')).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await canvas.findByRole('heading', { name: 'Step 2 of 3' })
    const step = canvasElement.querySelector('[data-step-in]') as HTMLElement
    await expect(step).toHaveAttribute('data-step-in', 'forward')
    const [slide] = step.getAnimations()
    await expect(slide?.effect?.getTiming().duration).toBe(200)
    // The same field, not a new one: its text is still there.
    await expect(field).toBeInTheDocument()
    await expect(field).toHaveValue('kept')

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    await canvas.findByRole('heading', { name: 'Step 1 of 3' })
    await expect(step).toHaveAttribute('data-step-in', 'back')
    await waitFor(() => expect(step.getAnimations()).toHaveLength(0))
    await expect(getComputedStyle(step).opacity).toBe('1')
  },
}

/** Phone, middle step: progress, body and a sticky Back + Continue bar. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...WithAside.args, aside: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(
      () => expect(canvas.queryByText('Review & submit')).toBeNull(),
      {
        timeout: 3000,
      },
    )
    await expect(
      await canvas.findByRole('button', { name: 'Back' }, { timeout: 3000 }),
    ).toBeVisible()
  },
}

/** Phone, first step: no Back, so Continue fills the whole bar. */
export const MobileFirstStep: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...TwoColumn.args },
}

/** Phone with context: a task summary region above the progress strip. */
export const MobileWithContext: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...WithAside.args, aside: undefined },
  render: (args) => <StepFlowLayout {...args} mobileTop={demoMobileTop} />,
}

/** Phone, error: the save error shows above the step content. */
export const MobileWithError: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...WithError.args },
}

/** Phone, final step: the submit label drops the trailing arrow. */
export const MobileFinalStep: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...FinalStep.args },
}

/** Phone, posting with photos: the busy button says which photo is going up. */
export const MobilePostingPhotos: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    ...TwoColumn.args,
    actions: {
      showBack: true,
      isFinal: true,
      continueLabel: 'Post task',
      continueLoading: true,
      continueLoadingText: 'Preparing photo 1 of 3',
      onBack: () => {},
      onContinue: () => {},
    },
  },
}

/** Phone, continue loading: the primary action shows a spinner. */
export const MobileContinueLoading: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...ContinueLoading.args, aside: undefined },
}

/** Phone, long content: the body scrolls and the action bar stays pinned. */
export const MobileLongContent: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { ...LongContent.args, aside: undefined },
}

/** Eight fields, so the step overflows its pane and scrolls on both layouts. */
const spacingFields = (
  <>
    {[
      'Total price',
      'Call-out fee',
      'Materials',
      'Parts supplier',
      'Earliest start',
      'Access notes',
      'Parking',
      'Anything else',
    ].map((label) => (
      <FormField key={label} label={label}>
        <Input placeholder="Add details" />
      </FormField>
    ))}
  </>
)

/**
 * Form spacing (FE-481): the description 8 under the title, the first field 24
 * under it, the fields 20 apart, the last one 20 above Continue at the end of the
 * scroll, Continue 48 tall, and no line over the bar. Desktop.
 */
export const Spacing: Story = {
  ...desktop1280,
  args: { ...WithAside.args, children: spacingFields },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await expectStepFlowFrame(canvasElement)
  },
}

/** The same frame on a phone (390 wide): the pane scrolls between the strip and the bar. */
export const SpacingPhone: Story = {
  ...phone390,
  args: { ...WithAside.args, aside: undefined, children: spacingFields },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await expectStepFlowFrame(canvasElement)
  },
}

/** Fourteen fields and a row of suggestion chips: far taller than a phone, so keyboard focus has to scroll. */
const tallStep = (
  <>
    {Array.from({ length: 14 }, (_, i) => `Field ${i + 1}`).map((label) => (
      <FormField key={label} label={label}>
        <Input placeholder="Add details" />
      </FormField>
    ))}
    <HStack gap={2} flexWrap="wrap">
      {['Add Dog walking', 'Add Cleaning', 'Add Gardening'].map((chip) => (
        <button key={chip} type="button">
          {chip}
        </button>
      ))}
    </HStack>
  </>
)

/**
 * Keyboard focus clears the pinned bar (WCAG 2.4.11): tabbing down a tall step
 * scrolls each field and chip to above Continue, never under it. Phone, where
 * the page scrolls under the bar. The page's `scroll-padding-bottom` is in
 * `globals.css`, which stories do not load, so the same rule is injected.
 */
export const FocusClearsBarPhone: Story = {
  ...phone390,
  decorators: [
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  args: { ...WithAside.args, aside: undefined, children: tallStep },
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole('button', {
      name: 'Continue',
    }).parentElement?.parentElement?.parentElement as HTMLElement
    await expect(await controlsUnderBar(bar)).toEqual([])
  },
}

/** Tall fields between the inputs: a multi-line field is the one the bar can half cover. */
const tallFieldsStep = (
  <>
    {['Title', 'Category'].map((label) => (
      <FormField key={label} label={label}>
        <Input placeholder="Add details" />
      </FormField>
    ))}
    {['Description', 'Notes', 'Access'].map((label) => (
      <FormField key={label} label={label}>
        <Textarea placeholder="Add details" minH="172px" />
      </FormField>
    ))}
    <FormField label="Budget">
      <Input placeholder="Add details" />
    </FormField>
  </>
)

/**
 * The same with the keyboard up (390 by 500): a 172px textarea that is only
 * partly above the bar when it takes focus is scrolled clear, its foot above
 * Continue with the 20 between, which the page's scroll padding alone does not
 * do (a partly visible control is left where it is). Tabbing down the step
 * leaves no field under the bar either.
 */
export const FocusClearsBarKeyboard: Story = {
  ...phone390Keyboard,
  decorators: [
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  args: { ...WithAside.args, aside: undefined, children: tallFieldsStep },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await expect(canvasElement.ownerDocument.defaultView?.innerHeight).toBe(500)
    const canvas = within(canvasElement)
    const bar = canvas.getByRole('button', { name: 'Continue' }).parentElement
      ?.parentElement as HTMLElement
    const textarea = canvas.getByLabelText('Description')

    // Half under the bar: its top 60 above the bar's top, so most of it is hidden.
    const barTop = () => bar.getBoundingClientRect().top
    window.scrollBy(0, textarea.getBoundingClientRect().top - (barTop() - 60))
    await waitFor(() =>
      expect(
        Math.abs(textarea.getBoundingClientRect().top - (barTop() - 60)),
      ).toBeLessThan(2),
    )
    await expect(textarea.getBoundingClientRect().bottom).toBeGreaterThan(
      barTop(),
    )

    textarea.focus()
    await waitFor(
      () =>
        expect(
          barTop() - textarea.getBoundingClientRect().bottom,
        ).toBeGreaterThan(formSpace.bodyToAction - 2),
      { timeout: 3000 },
    )

    await expect(await controlsUnderBar(bar)).toEqual([])
  },
}

/**
 * Pressing Continue from the middle of a tall step does not scroll the page: the
 * bar sits inside the padded foot of the scroll, so the padding is off while
 * focus is in the bar. Without that, the press scrolls the page to its end.
 */
export const PressingContinueKeepsScroll: Story = {
  ...phone390,
  decorators: [
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  args: { ...WithAside.args, aside: undefined, children: tallStep },
  play: async ({ canvasElement }) => {
    window.scrollTo(0, 300)
    await waitFor(() => expect(window.scrollY).toBe(300))
    const button = within(canvasElement).getByRole('button', {
      name: 'Continue',
    })
    await userEvent.click(button)
    // A moment for any scroll the press would cause.
    await new Promise((resolve) => setTimeout(resolve, 500))
    await expect(window.scrollY).toBe(300)
  },
}

/** The same on a laptop: the bar is pinned to the window there too, and the page scrolls under it. */
export const FocusClearsBarDesktop: Story = {
  ...desktop1280,
  decorators: [
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  args: { ...WithAside.args, children: tallStep },
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole('button', {
      name: 'Continue',
    }).parentElement?.parentElement?.parentElement as HTMLElement
    await expect(await controlsUnderBar(bar)).toEqual([])
  },
}

/** A save error is the first field group: 24 under the description, 20 above the first field. */
export const SpacingError: Story = {
  ...desktop1280,
  args: {
    ...WithError.args,
    aside: undefined,
    children: spacingFields,
  },
  play: async ({ canvasElement }) => {
    const { body } = await expectStepFlowFrame(canvasElement)
    const error = within(canvasElement).getByRole('alert')
    await expect(body.firstElementChild).toBe(error)
  },
}

/** Sections: the flow passes one `FormStack gap="section"`, which sits 20 under the error and the notice above it. */
export const SpacingSections: Story = {
  ...phone390,
  args: {
    ...TwoColumn.args,
    children: (
      <>
        <Text fontSize="sm">A note above the sections.</Text>
        <FormStack gap="section">
          {['Details', 'Timing'].map((title) => (
            <FormSection key={title} title={title}>
              <FormField label={`${title} one`}>
                <Input />
              </FormField>
              <FormField label={`${title} two`}>
                <Input />
              </FormField>
            </FormSection>
          ))}
        </FormStack>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const { body } = stepFlowOf(canvasElement)
    const [note, sections] = [...body.children] as HTMLElement[]
    await expect(gapBelow(note, sections)).toBe(formSpace.fieldGap)
    const [details, timing] = [...sections.children] as HTMLElement[]
    await expect(gapBelow(details, timing)).toBe(formSpace.sectionGap)
    // The title is 12 above its first field's label, and no rule is drawn.
    const title = canvas.getByRole('heading', { name: 'Details' })
    const label = canvas.getByText('Details one', { selector: 'label' })
    await expect(gapBelow(title, label)).toBe(formSpace.sectionTitleToField)
    await expect(getComputedStyle(timing).borderTopWidth).toBe('0px')
  },
}

/** Props-only stories for the exported parts: no layout args apply. */
type PartStory = StoryObj

const partParameters = {
  layout: 'padded',
  controls: { disable: true },
} as const

/** Heading: the step title with its supporting copy. */
export const HeadingDefault: PartStory = {
  parameters: partParameters,
  render: () => (
    <Box maxW="lg">
      <StepFlowHeading
        title="Your price"
        description="Quote the total for the whole job. The customer compares quotes side by side."
      />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    // The description is 8 under the title; the heading owns the 24 under it.
    const { title, description, heading } = stepFlowOf(canvasElement)
    await expect(gapBelow(title, description as HTMLElement)).toBe(
      formSpace.titleToSubtitle,
    )
    await expect(getComputedStyle(heading).marginBottom).toBe(
      `${formSpace.headerToBody}px`,
    )
  },
}

/** Heading, compact: a smaller title with tighter spacing. */
export const HeadingCompact: PartStory = {
  parameters: partParameters,
  render: () => (
    <Box maxW="lg">
      <StepFlowHeading
        compact
        title="Your price"
        description="Quote the total for the whole job."
      />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    // The map step's tighter header: 4 between the title and the description,
    // and no 24 under it (the card around it sets how far the first block is).
    const { title, description, heading } = stepFlowOf(canvasElement)
    await expect(gapBelow(title, description as HTMLElement)).toBe(4)
    await expect(getComputedStyle(heading).marginBottom).toBe('0px')
  },
}

/** Heading, title only: no supporting copy. */
export const HeadingTitleOnly: PartStory = {
  parameters: partParameters,
  render: () => (
    <Box maxW="lg">
      <StepFlowHeading title="Your price" />
    </Box>
  ),
}

/** Actions, first step: no Back, so Continue sits alone on the right. */
export const ActionsFirstStep: PartStory = {
  parameters: partParameters,
  render: () => <StepFlowActions onContinue={() => {}} />,
}

/** Actions with Back: the arrow alone on the left (44px, named Back), Continue on the right. */
export const ActionsWithBack: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions showBack onBack={() => {}} onContinue={() => {}} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const back = canvas.getByRole('button', { name: 'Back' })
    await expect(back).toBeVisible()
    await expect(back).toHaveTextContent('')
    const { width, height } = back.getBoundingClientRect()
    await expect(width).toBeGreaterThanOrEqual(44)
    await expect(height).toBeGreaterThanOrEqual(44)
    // Continue is the form height (48), and the bar draws no line and has no
    // padding above the buttons: the body above it ends 20 from them.
    const main = canvas.getByRole('button', { name: /Continue/ })
    await expect(heightOf(main)).toBe(formSpace.controlHeight)
    await expectNoBarLine(main)
    const bar = main.parentElement?.parentElement?.parentElement as HTMLElement
    await expect(getComputedStyle(bar).paddingTop).toBe('0px')
  },
}

/** Phone, actions with Back: the arrow alone, so Continue takes the rest of the bar. */
export const MobileActionsWithBack: PartStory = {
  parameters: partParameters,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: () => (
    <StepFlowActions showBack onBack={() => {}} onContinue={() => {}} />
  ),
  play: async ({ canvasElement }) => {
    const back = within(canvasElement).getByRole('button', { name: 'Back' })
    await expect(back).toHaveTextContent('')
    await expect(back.getBoundingClientRect().width).toBeGreaterThanOrEqual(44)
  },
}

/** Actions, final step: the submit label drops the trailing arrow. */
export const ActionsFinal: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack
      isFinal
      continueLabel="Start quoting"
      onBack={() => {}}
      onContinue={() => {}}
    />
  ),
}

/** Actions, waiting: the one answer it needs is missing, so the button is grey. It still answers a press. */
export const ActionsWaiting: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack={false}
      isFinal
      continueWaiting
      continueLabel="Post review"
      onContinue={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Post review' }),
    ).toBeEnabled()
  },
}

/** Actions, failed: why the press didn't work, 8 above the button, read out at once. */
export const ActionsError: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack={false}
      isFinal
      continueLabel="Send £85 quote"
      error="We couldn't send your quote. What you entered is still here. Try again."
      onContinue={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const alert = canvas.getByRole('alert')
    await expect(alert).toHaveTextContent(/^We couldn't send your quote/)
    await expect(
      gapBelow(alert, canvas.getByRole('button', { name: 'Send £85 quote' })),
    ).toBe(8)
  },
}

/** Actions, loading: Continue shows a spinner while the step saves. */
export const ActionsLoading: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack
      continueLoading
      onBack={() => {}}
      onContinue={() => {}}
    />
  ),
}

/** Actions, busy with a label: Post says which photo it's on, read out politely. */
export const ActionsLoadingWithLabel: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack
      isFinal
      continueLabel="Post task"
      continueLoading
      continueLoadingText="Uploading photo 2 of 3"
      onBack={() => {}}
      onContinue={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('button', { name: 'Uploading photo 2 of 3' }),
    ).toBeDisabled()
    await expect(
      canvasElement.querySelector('[aria-live="polite"]'),
    ).toHaveTextContent('Uploading photo 2 of 3')
  },
}

/** Actions, idle: the polite status stays in the page, empty, until Continue is busy. */
export const ActionsStatusIdle: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      continueLoadingText="Uploading photo 1 of 3"
      onContinue={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvasElement.querySelector('[aria-live="polite"]'),
    ).toBeEmptyDOMElement()
    await expect(canvas.getByRole('button', { name: 'Continue' })).toBeEnabled()
  },
}

/** Actions, custom labels: Back is named "Previous" (still just the arrow); Continue reads "Save and continue". */
export const ActionsCustomLabels: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowActions
      showBack
      backLabel="Previous"
      continueLabel="Save and continue"
      onBack={() => {}}
      onContinue={() => {}}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Previous' })).toBeVisible()
    await expect(canvas.queryByText('Previous')).toBeNull()
    await expect(
      canvas.getByRole('button', { name: 'Save and continue' }),
    ).toBeVisible()
  },
}

/** Actions, sticky: the bar pins to the bottom edge of a scrolling pane. */
export const ActionsSticky: PartStory = {
  parameters: partParameters,
  render: () => (
    <Box
      h="260px"
      overflowY="auto"
      borderWidth="1px"
      borderColor="border.default"
      borderRadius="lg"
      bg="bg.surface"
    >
      <Stack p={4} gap={3}>
        <Text fontSize="sm" color="text.muted">
          Scroll this pane: the action bar stays at the bottom edge.
        </Text>
        <Box h="600px" />
      </Stack>
      <StepFlowActions
        sticky
        showBack
        onBack={() => {}}
        onContinue={() => {}}
      />
    </Box>
  ),
}

/** Progress: the mobile strip with a step caption under the header. */
export const Progress: PartStory = {
  parameters: partParameters,
  render: () => (
    <StepFlowProgress
      value={40}
      label="Step 2 of 5 · Your price"
      trackLabel="Quote progress"
    />
  ),
}

/**
 * Page layout rules (FE-493), at five window widths. The header is in the page
 * container (R1, R2): Close on the logo line, the bar ending on the menu line.
 * Below lg the step is one column (R3): 720 (or the container, when narrower),
 * left-aligned on the logo line, and Continue ends inside it. From lg the
 * stepper rail and the panel fill the container, logo line to menu line.
 */
function rulesAt(width: number): Story {
  return {
    args: { ...TwoColumn.args },
    ...viewportAt(width),
    render: (args) => <StepFlowLayout {...args} header={demoHeader} />,
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)
      const title = await canvas.findByRole('heading', { level: 1 })
      expectStepFlowHeader(canvasElement, width)
      // One `main` holds the step; the flow header sits outside it.
      const mains = canvasElement.querySelectorAll('main')
      await expect(mains).toHaveLength(1)
      await expect(mains[0]?.contains(title)).toBe(true)
      await expect(mains[0]?.contains(canvas.getByRole('banner'))).toBe(false)
      expectStepColumn(
        canvasElement,
        width,
        canvas.getByRole('button', { name: /Continue/ }),
      )
    },
  }
}

export const Rules390: Story = rulesAt(390)
export const Rules820: Story = rulesAt(820)
export const Rules1024: Story = rulesAt(1024)
export const Rules1366: Story = rulesAt(1366)
export const Rules1920: Story = rulesAt(1920)

/**
 * No rail: a one-screen form is one centred card from lg, as wide as a status
 * card, from the top so it can grow down. Below lg it is the usual column.
 */
function cardRulesAt(width: number): Story {
  return {
    args: {
      ...TwoColumn.args,
      stepper: undefined,
      actions: { showBack: false, isFinal: true, continueLabel: 'Post review' },
    },
    render: (args) => <StepFlowLayout {...args} header={demoHeader} />,
    ...stepFlowCardRulesAt(width, 'Post review'),
  }
}

export const OneCard390: Story = cardRulesAt(390)
export const OneCard1024: Story = cardRulesAt(1024)
export const OneCard1920: Story = cardRulesAt(1920)

/** The bar stays in reach on a laptop too: pinned to the window's foot, not the form's. */
export const BarPinnedOnDesktop: Story = {
  ...desktop1280,
  args: { ...LongContent.args },
  render: (args) => (
    <StepFlowLayout {...args} header={demoHeader}>
      {longFields}
      {longFields}
    </StepFlowLayout>
  ),
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    const bar = canvasElement.querySelector(
      '[data-step-flow-bar]',
    ) as HTMLElement
    const page = canvasElement.ownerDocument.documentElement
    await expect(page.scrollHeight).toBeGreaterThan(window.innerHeight)
    await expect(bar.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    )
  },
}
