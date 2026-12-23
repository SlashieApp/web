import { Currency, TaskDateTimeType, TaskPaymentMethod } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test'

import {
  desktop1280,
  expectStepFlowFrame,
  expectWidth,
  phone390,
  phone390Keyboard,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { townOnly } from '@/utils/taskLocationDisplay'
import { Button, FormStack, StepFlowHeader, StepFlowProgress } from '@ui'
import type { CreateTaskFormFieldValues } from '../../../createTaskFormSchema'
import { createTaskProgress } from '../../../helpers/createTaskSteps'
import bag from '../../../i11n.json'
import { type CreateTaskStepId, createTaskStep } from '../../../views'
import {
  CREATE_TASK_PHONE_VIEWPORTS,
  storyStepCard,
  storyVisibleMapHeight,
  withPopularCategories,
} from '../../createTaskStoryFixtures'
import { CreateTaskAddressSection } from '../../ui/sections/CreateTaskAddressSection'
import { CreateTaskBasicsSection } from '../../ui/sections/CreateTaskBasicsSection'
import { CreateTaskLocationSection } from '../../ui/sections/CreateTaskLocationSection'
import { CreateTaskSummarySection } from '../../ui/sections/CreateTaskSummarySection'
import { CreateTaskLocationMap } from '../map/CreateTaskLocationMap'
import { CreateTaskMapLayout, type StepDirection } from './CreateTaskMapLayout'
import { CreateTaskStepper } from './CreateTaskStepper'

/** The demo's steps: one per map mode, and the review for Post. */
const DEMO_STEPS = ['location', 'details', 'review'] as const
type DemoStep = (typeof DEMO_STEPS)[number]

const ORDER: CreateTaskStepId[] = [
  'location',
  'details',
  'photos',
  'timingBudget',
  'review',
]

type CreateTaskMapDemoProps = {
  accessToken?: string
  /** Where the demo opens; Continue and Back walk the demo's steps. */
  start: DemoStep
  place?: string
  lat?: string
  lng?: string
  locateUnavailable?: boolean
  /** Save/submit error shown above the step content. */
  errorText?: string
  /** The review step's Post task, loading. */
  publishing?: boolean
}

/** A finished draft for the review step's summary. */
const REVIEW_SUMMARY = {
  title: 'Mount bookshelf on living room wall',
  description: 'Two shelves, wall studs already marked.',
  categories: ['Handyman', 'Assembly'],
  area: 'Watford',
  streetAddress: '12 Example Street, Watford, WD17 1JJ',
  datetimeType: TaskDateTimeType.Flexible,
  preferredDate: '',
  preferredTime: '',
  budgetMajor: '80',
  budgetCurrency: Currency.Gbp,
  budgetUnit: '',
  openBudget: false,
  paymentMethods: [TaskPaymentMethod.BankTransfer],
  photoCount: 0,
}

/**
 * Location (the map over the form, the whole stage on desktop) to the task
 * (the whole screen on phones, under a band on desktop) to the review.
 */
function CreateTaskMapDemo({
  accessToken,
  start,
  place = '',
  lat = '',
  lng = '',
  locateUnavailable = false,
  errorText,
  publishing = false,
}: CreateTaskMapDemoProps) {
  const [step, setStep] = useState<DemoStep>(start)
  const [location, setLocation] = useState(place)
  const [locationLat, setLocationLat] = useState(lat)
  const [locationLng, setLocationLng] = useState(lng)
  const [categories, setCategories] = useState<string[]>([])
  const { register } = useForm<CreateTaskFormFieldValues>()
  const copy = bag.en.steps[step]
  const progress = createTaskProgress(step)
  const view = createTaskStep(step)
  const [direction, setDirection] = useState<StepDirection | null>(null)
  const move = (by: 1 | -1) => {
    setDirection(by === 1 ? 'forward' : 'back')
    setStep((now) => DEMO_STEPS[DEMO_STEPS.indexOf(now) + by] ?? now)
  }

  return (
    <CreateTaskMapLayout
      header={
        <StepFlowHeader
          title="Post a task"
          exitHref="/search"
          closeLabel="Close task creation"
        />
      }
      progress={
        <StepFlowProgress
          value={progress.percent}
          label={`Step ${progress.index} of ${progress.total} · ${copy.label}`}
          trackLabel="Task creation progress"
        />
      }
      stepper={
        <CreateTaskStepper
          active={step}
          done={new Set(ORDER.slice(0, ORDER.indexOf(step)))}
          onSelect={(id) => {
            if ((DEMO_STEPS as readonly string[]).includes(id)) {
              setStep(id as DemoStep)
            }
          }}
        />
      }
      map={
        <CreateTaskLocationMap
          accessToken={accessToken}
          location={location}
          locationLat={locationLat}
          locationLng={locationLng}
          onLocationChange={setLocation}
          onLocationLatChange={setLocationLat}
          onLocationLngChange={setLocationLng}
          publicArea={townOnly(location) ?? ''}
          collapsed={view.map !== 'full'}
        />
      }
      mapMode={view.map}
      bandOverlay={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          borderRadius="full"
          aria-label="Change the task location"
          onClick={() => setStep('location')}
        >
          {`Near ${townOnly(location) ?? 'Watford'} · Change`}
        </Button>
      }
      stepKey={step}
      stepDirection={direction}
      title={copy.title}
      description={copy.description}
      errorText={errorText}
      actions={{
        showBack: step !== 'location',
        onBack: () => move(-1),
        onContinue: () => move(1),
        ...(step === 'review'
          ? {
              continueLabel: 'Post task',
              continueLoading: publishing,
              isFinal: true,
            }
          : {}),
      }}
    >
      {step === 'location' ? (
        <FormStack gap="section">
          <CreateTaskLocationSection locateUnavailable={locateUnavailable} />
          <CreateTaskAddressSection
            titled
            register={register}
            pinAddress={location}
            onUsePinAddress={() => {}}
          />
        </FormStack>
      ) : step === 'details' ? (
        <CreateTaskBasicsSection
          bare
          register={register}
          categories={categories}
          onCategoriesChange={setCategories}
        />
      ) : step === 'review' ? (
        <CreateTaskSummarySection
          summary={REVIEW_SUMMARY}
          onEdit={(id) => {
            if ((DEMO_STEPS as readonly string[]).includes(id)) {
              setStep(id as DemoStep)
            }
          }}
        />
      ) : null}
    </CreateTaskMapLayout>
  )
}

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

const meta = {
  title: 'Create task/CreateTaskMapLayout',
  component: CreateTaskMapDemo,
  parameters: {
    layout: 'fullscreen',
    viewport: { options: CREATE_TASK_PHONE_VIEWPORTS },
  },
  decorators: [withPopularCategories()],
  args: {
    accessToken: TOKEN,
    start: 'location',
    place: 'Watford, Hertfordshire, England, United Kingdom',
    lat: '51.656500',
    lng: '-0.390300',
  },
} satisfies Meta<typeof CreateTaskMapDemo>

export default meta
type Story = StoryObj<typeof meta>

/** Step 1 on desktop: the map fills the stage, the form is a card on it. */
export const FullScreenLocation: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Where is the task?' }),
    ).toBeVisible()
    await expect(canvas.getByText('Workers will see: Watford')).toBeVisible()
    // The page is one window tall: a long form scrolls inside its card.
    const page = canvasElement.ownerDocument.documentElement
    await expect(page.scrollHeight).toBeLessThanOrEqual(window.innerHeight)
    const card = canvasElement.querySelector('[data-create-task-card]')
    await expect(
      card?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
    ).toBeLessThan(window.innerHeight)
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeVisible()
  },
}

/** Desktop, the later steps: the band stays above the form, with its area chip. */
export const DesktopBandForm: Story = {
  args: { start: 'details' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What needs doing?' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Change the task location' }),
    ).toBeVisible()
    await expect(await storyVisibleMapHeight(canvasElement)).toBeGreaterThan(90)
  },
}

/** Opened from `/search`: starts on the search map centre with its label. */
export const SearchStart: Story = {
  args: {
    place: 'Camden Town, London, England, United Kingdom',
    lat: '51.539000',
    lng: '-0.142600',
  },
}

/** No `/search` centre or location yet: London camera, no chosen pin. */
export const LondonFallback: Story = {
  args: { place: '', lat: '', lng: '' },
}

/** Location denied or unavailable: London, plus a search/drag hint. */
export const GeolocationDenied: Story = {
  args: { place: '', lat: '', lng: '', locateUnavailable: true },
}

/** No Mapbox token configured: a message replaces the map behind the card. */
export const MissingMapboxToken: Story = {
  args: { accessToken: undefined },
}

/** Location step with a save error above the address. */
export const FullScreenWithError: Story = {
  args: { errorText: 'Search or move the map to set your task area.' },
}

/** Later step with a save error above the fields. */
export const CollapsedWithError: Story = {
  args: {
    start: 'details',
    errorText: 'Some details are missing - check earlier steps.',
  },
}

/** Final step while publishing: the Publish button is loading. */
export const Publishing: Story = {
  args: { start: 'review', publishing: true },
}

/**
 * iPhone SE (1st gen), location step: the map on top with the area under the
 * pin, the form on a sheet over its foot, Continue pinned.
 */
export const MobileLocation: Story = {
  globals: { viewport: { value: 'iphoneSe1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('heading', { name: 'Where is the task?' }),
    ).toBeVisible()
    await expect(canvas.getByText('Workers will see: Watford')).toBeVisible()
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeVisible()
    await expect(canvas.getByLabelText(/Address line 1/)).toBeInTheDocument()
    // 40% of the screen, less the 16 the sheet covers.
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(
      Math.round(window.innerHeight * 0.4) - 16,
    )
  },
}

/**
 * Phones, the later steps (FE-355): one clean screen. The header and the
 * progress strip, then the step heading right under them, the fields and the
 * sticky Back and Continue; no band and no area chip.
 */
export const MobileFullScreenForm: Story = {
  args: { start: 'details' },
  globals: { viewport: { value: 'iphoneSe2' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What needs doing?' }),
    ).toBeVisible()
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)
    await expect(
      canvas.queryByRole('button', { name: 'Change the task location' }),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: 'Back' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeVisible()
  },
}

/**
 * Phones: Continue on the location step slides the form up over the map
 * until it fills the screen; between full-screen steps only the content
 * slides, from the side you are heading to; Back to the location brings the
 * map in again.
 */
export const MobileFormSlidesOverTheMap: Story = {
  args: { start: 'location' },
  globals: { viewport: { value: 'iphoneSe2' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    const map = await storyVisibleMapHeight(canvasElement)
    await expect(map).toBeGreaterThan(200)
    const stepSlides = () =>
      canvasElement
        .querySelector('[data-step-in]')
        ?.getAttribute('data-step-in')

    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    await expect(
      getComputedStyle(storyStepCard(canvasElement)).animationName,
    ).toBe('slide-from-bottom-full')
    // The whole form is arriving: the step inside it does not slide as well.
    await expect(stepSlides()).toBeUndefined()
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)
    await expect(
      canvas.queryByRole('button', { name: 'Change the task location' }),
    ).toBeNull()

    // Between full-screen steps the form stays and its content slides.
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await canvas.findByRole('heading', { name: 'Check and post' })
    await expect(
      storyStepCard(canvasElement, /Post task/).getAnimations(),
    ).toHaveLength(0)
    await expect(stepSlides()).toBe('forward')
    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    await expect(storyStepCard(canvasElement).getAnimations()).toHaveLength(0)
    await expect(stepSlides()).toBe('back')

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(map)
  },
}

/**
 * Android browsers that shrink the window for the keyboard (Arc, in-app
 * browsers): while the address field has focus, a resize brings it back to
 * the middle of the screen, clear of the sticky Continue bar (FE-352).
 */
export const KeyboardResizeKeepsFieldInView: Story = {
  args: { start: 'location' },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const field = await within(canvasElement).findByLabelText(/address line 1/i)
    const calls: unknown[] = []
    const spy = spyOn(field, 'scrollIntoView').mockImplementation((options) => {
      calls.push(options)
    })
    try {
      field.focus()
      window.dispatchEvent(new Event('resize'))
      await expect(calls).toContainEqual({ block: 'center' })
      field.blur()
      calls.length = 0
      window.dispatchEvent(new Event('resize'))
      await expect(calls).toHaveLength(0)
    } finally {
      spy.mockRestore()
    }
  },
}

/** The full-screen form keeps it: a focused title field comes back into view on resize. */
export const FullScreenFormKeepsFieldInView: Story = {
  args: { start: 'details' },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const field = await within(canvasElement).findByLabelText(/Task title/)
    await waitFor(() =>
      expect(getComputedStyle(field).scrollMarginBottom).toBe('112px'),
    )
    const calls: unknown[] = []
    const spy = spyOn(field, 'scrollIntoView').mockImplementation((options) => {
      calls.push(options)
    })
    try {
      field.focus()
      window.visualViewport?.dispatchEvent(new Event('resize'))
      window.dispatchEvent(new Event('resize'))
      await expect(calls).toContainEqual({ block: 'center' })
    } finally {
      field.blur()
      spy.mockRestore()
    }
  },
}

/**
 * Form spacing (FE-481), details onward: the title, the description 8 under it,
 * the first field 24 under that, the fields 20 apart, the last one 20 above
 * Continue (48 tall), no line over the bar. Desktop.
 */
export const SpacingDetails: Story = {
  ...desktop1280,
  args: { start: 'details' },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await within(canvasElement).findByRole('heading', {
      name: 'What needs doing?',
    })
    await expectStepFlowFrame(canvasElement)
  },
}

/**
 * The same frame on a phone, where the form has the whole screen. The Task
 * step is short now (title and categories), so it only fills the pane, and
 * the last gap above the pinned Continue is measurable, on a 390 by 500 phone.
 */
export const SpacingDetailsPhone: Story = {
  ...phone390Keyboard,
  args: { start: 'details' },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await within(canvasElement).findByRole('heading', {
      name: 'What needs doing?',
    })
    await expectStepFlowFrame(canvasElement)
  },
}

/** The review step: what workers will see, then Post task. */
export const SpacingReview: Story = {
  ...desktop1280,
  args: { start: 'review' },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('heading', {
      name: 'Check and post',
    })
    await expectStepFlowFrame(canvasElement, {
      button: /Post task/,
    })
  },
}

/** The location step has the same frame, on the sheet under the map. */
export const SpacingLocationPhone: Story = {
  ...phone390,
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await within(canvasElement).findByRole('heading', {
      name: 'Where is the task?',
    })
    await expectStepFlowFrame(canvasElement)
  },
}

/** And on desktop, in the card on the map. */
export const SpacingLocationDesktop: Story = {
  ...desktop1280,
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await within(canvasElement).findByRole('heading', {
      name: 'Where is the task?',
    })
    await expectStepFlowFrame(canvasElement)
  },
}

/** What there is to say about the map comes first, then the address, a section (32) away. */
export const SpacingLocationNotes: Story = {
  ...phone390,
  args: { locateUnavailable: true, errorText: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const hint = await canvas.findByText(/couldn.t get your location/i)
    const address = canvas.getByRole('heading', { name: 'Exact address' })
    await expect(gapBelow(hint, address)).toBe(formSpace.sectionGap)
  },
}
