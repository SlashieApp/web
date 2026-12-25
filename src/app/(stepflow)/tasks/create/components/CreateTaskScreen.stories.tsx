import {
  TaskContactMethod,
  TaskDateTimeType,
  TaskStatus,
} from '@codegen/schema'
import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ReactNode, useEffect, useState } from 'react'
import { expect, spyOn, userEvent, waitFor, within } from 'storybook/test'

import { type MeSnapshot, useUserStore } from '@/app/(auth)/store/user'
import { getContactOptions } from '@/app/(dashboard)/profile/profileEligibility'
import {
  expectAddPhotosPopUp,
  photoFailingClient,
  signedInPoster,
  withToastHost,
} from '@/app/(stepflow)/photoPopUp.testing'
import {
  compactMapRulesAt,
  stepFlowRulesAt,
} from '@/app/(stepflow)/stepFlowPageRules.testing'
import {
  desktop1280,
  expectStepFlowFrame,
  expectWidth,
  phone390,
  phone390Keyboard,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import {
  storyDateInDays,
  storyHeicPhoto,
  withStoryApollo,
} from '@/app/(stepflow)/stepflowStoryHelpers'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { STEP_FLOW_BAR_RULE } from '@/ui/StepFlowLayout/stepFlowBar'
import { controlsUnderBar } from '@/ui/focusClearance.testing'

import {
  type CreateTaskDraftValues,
  createTaskDraftKey,
  saveCreateTaskDraft,
} from '../helpers/createTaskDraft'
import type { CreateTaskStepId } from '../views'
import { CreateTaskScreen } from './CreateTaskScreen'
import {
  CREATE_TASK_PHONE_VIEWPORTS,
  storyStepCard,
  storyVisibleMapHeight,
  withPopularCategories,
} from './createTaskStoryFixtures'

const USER = 'story-poster'
const ORDER: CreateTaskStepId[] = [
  'location',
  'details',
  'photos',
  'timingBudget',
  'review',
]

const answers: CreateTaskDraftValues = {
  title: 'Fix a leaking kitchen tap',
  description:
    'The cold tap drips all the time. The washer probably needs replacing.',
  categories: ['Plumbing'],
  addressLine1: '12 Example Street',
  addressLine2: '',
  city: 'London',
  county: '',
  postcode: 'SW1A 1AA',
  acceptedProhibitedUse: true,
  mapPlaceName: 'Westminster, London',
  locationLat: '51.501000',
  locationLng: '-0.141000',
  datetimeType: TaskDateTimeType.Flexible,
  preferredDate: storyDateInDays(3),
  preferredTime: '09:00',
  budgetMajor: '80',
  budgetAnswered: true,
  budgetUnit: '',
  openBudget: false,
}

/** A fresh visit: no draft on this browser. */
const fresh: Decorator = (Story) => {
  window.localStorage.removeItem(createTaskDraftKey(USER))
  return <Story />
}

/** A returning poster: their draft opens on `step` with the answers so far. */
function atStep(
  step: CreateTaskStepId,
  values: CreateTaskDraftValues = answers,
): Decorator {
  return (Story) => {
    saveCreateTaskDraft(window.localStorage, createTaskDraftKey(USER), {
      step,
      done: ORDER.slice(0, ORDER.indexOf(step)),
      values,
    })
    return <Story />
  }
}

/** A step has arrived: its title has slid in and is fully showing. */
async function arrived(heading: HTMLElement) {
  await waitFor(() => expect(heading).toBeVisible())
  return heading
}

/** On the location step with the pin set but no exact address yet. */
const addressToAdd = atStep('location', {
  ...answers,
  addressLine1: '',
  city: '',
  postcode: '',
})

/** A small PNG, as the photo library hands it over. */
async function storyPng(name: string, color: string): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 120
  canvas.height = 90
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas')
  context.fillStyle = color
  context.fillRect(0, 0, 120, 90)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  if (!blob) throw new Error('No PNG')
  return new File([blob], name, { type: 'image/png' })
}

/** The photo button's library input (not the camera's). */
function photoLibrary(canvasElement: HTMLElement): HTMLInputElement {
  const library = canvasElement.querySelector<HTMLInputElement>(
    'input[type="file"]:not([capture])',
  )
  if (!library) throw new Error('No library input')
  return library
}

/** The map, hidden on phones once the form has the whole screen. */
function stepMap(canvasElement: HTMLElement): Element {
  const map = canvasElement.querySelector('[data-map-style]')
  if (!map) throw new Error('No map')
  return map
}

/**
 * The browser shares its location at once, as it does for most posters, so
 * the pin starts there (no "couldn't get your location" hint). The real
 * geolocation comes back after the story.
 */
function shareLocation() {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (found: PositionCallback) =>
        found({
          coords: { latitude: 51.501, longitude: -0.141 },
        } as GeolocationPosition),
    },
  })
  return () => {
    Reflect.deleteProperty(navigator, 'geolocation')
  }
}

/**
 * Phones, location step (FE-706): the map with the area under its pin, then
 * the question on a sheet over its foot, and the start of the exact address
 * above Continue. Fresh visits, so no draft notice takes room.
 */
function phoneLocation(
  viewport: keyof typeof CREATE_TASK_PHONE_VIEWPORTS,
): Story {
  const { width, height } = CREATE_TASK_PHONE_VIEWPORTS[viewport].styles
  return {
    decorators: [fresh],
    beforeEach: shareLocation,
    globals: { viewport: { value: viewport } },
    play: async ({ canvasElement }) => {
      await confirmAllowedTasks(canvasElement)
      const canvas = within(canvasElement)
      await canvas.findByRole('heading', { name: 'Where is the task?' })
      await expect(`${window.innerWidth}px`).toBe(width)
      await expect(`${window.innerHeight}px`).toBe(height)
      await expect(canvas.getByText('Step 1 of 5 · Location')).toBeVisible()
      await expect(
        canvas.getByText(
          'Move the map so the pin sits near the job. Workers only see this approximate area, not your address.',
        ),
      ).toBeVisible()
      // The town once the lookup answers; until then, move the map.
      await expect(
        canvas.getByText(
          /^(Workers will see: .+|Move the map to set the area\.)$/,
        ),
      ).toBeVisible()
      // 40% of the screen, less the 16 the sheet covers.
      const map = await storyVisibleMapHeight(canvasElement)
      await expect(map).toBe(Math.round(window.innerHeight * 0.4) - 16)
      // The address has started before anyone scrolls.
      const next = canvas.getByRole('button', { name: /Continue/ })
      await expect(next).toBeVisible()
      await expect(
        canvas
          .getByRole('heading', { name: 'Exact address' })
          .getBoundingClientRect().bottom,
      ).toBeLessThan(next.getBoundingClientRect().top)
    },
  }
}

/**
 * The poster's account has Slashie Pro (`me.membership.hasPro`) while the
 * story is on screen: Urgent and budget units show (FE-603). The account
 * that was there comes back after it.
 */
function ProAccount({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const before = useUserStore.getState().me
    useUserStore.setState({
      me: { membership: { hasPro: true } } as MeSnapshot,
    })
    setReady(true)
    return () => useUserStore.setState({ me: before })
  }, [])
  return ready ? children : null
}

const withPro: Decorator = (Story) => (
  <ProAccount>
    <Story />
  </ProAccount>
)

const zhHk: Decorator = (Story) => (
  <LocaleProvider>
    <Story />
  </LocaleProvider>
)

/**
 * The create flow, one story per step view (see `views/README.md`). Later
 * steps open from a saved draft, as they would for a returning poster. The
 * signed-out redirect and the loading splash are the page's, not the screen's.
 */
const meta = {
  title: 'Create task/CreateTaskScreen',
  component: CreateTaskScreen,
  parameters: {
    layout: 'fullscreen',
    viewport: { options: CREATE_TASK_PHONE_VIEWPORTS },
  },
  decorators: [withPopularCategories()],
  args: {
    userId: USER,
    emailVerified: true,
    preferredContactDefault: TaskContactMethod.InApp,
    contactOptions: getContactOptions({
      emailVerified: true,
      phoneVerified: true,
    } as MeSnapshot),
  },
} satisfies Meta<typeof CreateTaskScreen>

export default meta
type Story = StoryObj<typeof meta>

/** The allowed-tasks notice's words, in English or zh-HK. */
const ALLOWED_TASKS_EN = {
  heading: /Allowed tasks only/,
  confirm: /I confirm this task is legal/,
  continue: 'Continue',
}
const ALLOWED_TASKS_ZH_HK = {
  heading: /只限允許的任務/,
  confirm: /我確認此任務合法/,
  continue: '繼續',
}

/** Dismiss the allowed-tasks notice that opens on a fresh location step. */
async function confirmAllowedTasks(
  canvasElement: HTMLElement,
  copy = ALLOWED_TASKS_EN,
) {
  const dialog = await within(canvasElement.ownerDocument.body).findByRole(
    'dialog',
    { name: copy.heading },
  )
  await userEvent.click(
    within(dialog).getByRole('checkbox', { name: copy.confirm }),
  )
  await userEvent.click(
    within(dialog).getByRole('button', { name: copy.continue }),
  )
  await waitFor(() => expect(dialog).not.toBeVisible())
}

/**
 * The location step's page rules (R5). A fresh visit opens the allowed-tasks
 * notice over the page, so it is confirmed before the rules are measured.
 */
function locationRulesAt(width: number): Story {
  const rules = compactMapRulesAt(width)
  return {
    decorators: [fresh],
    ...rules,
    play: async (context) => {
      await confirmAllowedTasks(context.canvasElement)
      await rules.play(context)
    },
  }
}

/**
 * create.location: the map, the question, and the exact address with who it is
 * shared with; one screen, no Back. "Use {address}" waits for the pin.
 */
export const Location: Story = {
  decorators: [fresh],
  play: async ({ canvasElement }) => {
    await confirmAllowedTasks(canvasElement)
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Where is the task?' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(/Workers only see this approximate area/),
    ).toBeVisible()
    await expect(
      canvas.getByRole('region', { name: 'Exact address' }),
    ).toHaveTextContent(
      'Only shared with the worker you accept, after you accept their quote.',
    )
    const field = canvas.getByLabelText(/Address line 1/)
    await expect(field).toHaveValue('')
    // Said once, under the section's title.
    await expect(field).not.toHaveAccessibleDescription()
    await expect(
      canvas.queryByText('Shared only with the worker you accept.'),
    ).toBeNull()
    await expect(canvas.queryByRole('button', { name: /Back/ })).toBeNull()
  },
}

/** A draft with an address restores it here; Continue goes on to the task. */
export const LocationContinue: Story = {
  decorators: [atStep('location')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByLabelText(/Address line 1/)).toHaveValue(
      '12 Example Street',
    )
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('London')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('SW1A 1AA')
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    // The map shrinks to the band and the form fades in.
    await arrived(
      await canvas.findByRole('heading', { name: 'What needs doing?' }),
    )
  },
}

/** Continue with the pin but no address: the field says what's missing and takes focus. */
export const LocationAddressMissing: Story = {
  decorators: [addressToAdd],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    const field = canvas.getByLabelText(/Address line 1/)
    await waitFor(() => expect(field).toHaveFocus())
    await expect(field).toHaveAccessibleDescription(
      /Add the first line of the address\./,
    )
    // It goes as soon as something is typed, not when the field is left.
    await userEvent.type(field, '12')
    await waitFor(() => expect(field).not.toHaveAccessibleDescription())
  },
}

/**
 * Continue with nothing at all: the map says what it needs, and so does the
 * address. The first of them takes the focus.
 */
export const LocationNothingYet: Story = {
  decorators: [fresh],
  play: async ({ canvasElement }) => {
    await confirmAllowedTasks(canvasElement)
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    const note = await canvas.findByText(
      'Search or move the map to set the area.',
    )
    await waitFor(() => expect(note).toHaveFocus())
    await expect(
      canvas.getByLabelText(/Address line 1/),
    ).toHaveAccessibleDescription(/Add the first line of the address\./)
    await expect(
      canvas.getByRole('heading', { name: 'Where is the task?' }),
    ).toBeVisible()
  },
}

/**
 * "Use {address}" splits the pin's label into the five fields, only when
 * tapped. The label here has a street, so line 1 is filled too.
 */
export const LocationUsePinAddress: Story = {
  decorators: [
    atStep('location', {
      ...answers,
      addressLine1: '',
      city: '',
      postcode: '',
      mapPlaceName:
        '12 Clarendon Road, Watford, Hertfordshire, WD17 1JJ, United Kingdom',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = await canvas.findByLabelText(/Address line 1/)
    await expect(field).toHaveValue('')
    await userEvent.click(
      canvas.getByRole('button', {
        name: 'Use 12 Clarendon Road, Watford, Hertfordshire, WD17 1JJ',
      }),
    )
    await expect(field).toHaveValue('12 Clarendon Road')
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('Watford')
    await expect(canvas.getByLabelText(/^County/)).toHaveValue('Hertfordshire')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('WD17 1JJ')
  },
}

/** create.details (desktop): title, categories and description under the map band; photos have their own step. */
export const Details: Story = {
  decorators: [atStep('details')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What needs doing?' }),
    ).toBeVisible()
    await expect(canvas.getByLabelText(/Task title/)).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Add photos' }),
    ).toBeNull()
    await expect(
      canvas.getByRole('button', { name: 'Change the task location' }),
    ).toBeVisible()
    await expect(
      canvas.getByText('We kept your unfinished task.'),
    ).toBeVisible()
  },
}

/** Phones, the later steps (FE-355): the form has the whole screen, with no map or area chip. */
export const DetailsPhone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: [atStep('details')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What needs doing?' }),
    ).toBeVisible()
    await expect(canvas.getByText('Step 2 of 5 · Task')).toBeVisible()
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)
    await expect(stepMap(canvasElement)).not.toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Change the task location' }),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: 'Back' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeVisible()
  },
}

/**
 * Phones: Continue on the location step slides the form up from the bottom
 * over the map; then it has the whole screen and the map is gone. The title
 * takes focus once the form has stopped, at the top of the page.
 */
export const LocationToDetailsPhone: Story = {
  decorators: [atStep('location')],
  globals: { viewport: { value: 'iphoneSe2' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    await expect(await storyVisibleMapHeight(canvasElement)).toBeGreaterThan(
      200,
    )
    await expect(stepMap(canvasElement)).toBeVisible()
    // As someone who has just filled in the address: at the end of the page.
    window.scrollTo(0, document.body.scrollHeight)

    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    const heading = await canvas.findByRole('heading', {
      name: 'What needs doing?',
    })
    await expect(
      getComputedStyle(storyStepCard(canvasElement)).animationName,
    ).toBe('slide-from-bottom-full')
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)
    await expect(stepMap(canvasElement)).not.toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Change the task location' }),
    ).toBeNull()
    await expect(canvas.getByText('Step 2 of 5 · Task')).toBeVisible()
    await waitFor(() =>
      expect(heading.closest('[tabindex="-1"]')).toHaveFocus(),
    )
    await expect(window.scrollY).toBe(0)
  },
}

/** Phones: Back from the task brings the map in again, with the address kept. */
export const DetailsBackToLocationPhone: Story = {
  decorators: [atStep('details')],
  globals: { viewport: { value: 'iphoneSe2' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    await expect(await storyVisibleMapHeight(canvasElement)).toBeGreaterThan(
      200,
    )
    await expect(stepMap(canvasElement)).toBeVisible()
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue(
      '12 Example Street',
    )
  },
}

/** Desktop: from the task on, the map is a band over the form with its area chip, and nothing slides. */
export const LocationToDetailsDesktop: Story = {
  decorators: [atStep('location')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Where is the task?' })
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    await expect(
      getComputedStyle(storyStepCard(canvasElement)).animationName,
    ).toBe('none')
    await expect(await storyVisibleMapHeight(canvasElement)).toBeGreaterThan(90)
    await expect(stepMap(canvasElement)).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Change the task location' }),
    ).toBeVisible()
  },
}

/**
 * create.timingBudget: both questions on one screen, each a section with its
 * own title. Picking a date and time shows the date and time fields.
 */
export const Timing: Story = {
  decorators: [atStep('timingBudget')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Timing and budget' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('region', { name: 'When do you need it?' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('region', { name: 'Do you have a budget in mind?' }),
    ).toBeVisible()
    await userEvent.click(
      await canvas.findByRole('radio', { name: 'On a date and time' }),
    )
    // The field shows the draft's day and time; it opens the date dialog.
    const date = canvas.getByRole('button', { name: /^Date/ })
    await expect(date).toHaveTextContent(/, 09:00$/)
    await userEvent.click(date)
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: /Choose a date and time/ },
    )
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: '09', pressed: true }),
      ).toBeVisible(),
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(dialog).not.toBeVisible())
    // Urgent is shown without Pro, locked.
    const urgent = canvas.getByRole('checkbox', { name: /Mark as urgent/ })
    await expect(urgent).toBeDisabled()
    await expect(
      canvasElement.querySelector('[data-urgent-lock]'),
    ).not.toBeNull()
  },
}

/**
 * create.timingBudget with Slashie Pro (FE-603, Ryan 22 Nov): "Mark as urgent"
 * follows the timing choice, off until it is ticked.
 */
export const TimingUrgentWithPro: Story = {
  decorators: [atStep('timingBudget'), withPro],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const urgent = await canvas.findByRole('checkbox', {
      name: /Mark as urgent/,
    })
    await expect(urgent).not.toBeChecked()
    await userEvent.click(urgent)
    await expect(urgent).toBeChecked()
    await expect(
      canvas.getByText('Workers see an Urgent tag on your task.'),
    ).toBeVisible()
  },
}

/** A date that has passed is turned down on Continue, and takes the focus. */
export const DateInThePast: Story = {
  decorators: [
    atStep('timingBudget', {
      ...answers,
      datetimeType: TaskDateTimeType.Before,
      preferredDate: storyDateInDays(-2),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: /Continue/ }),
    )
    await expect(
      await canvas.findByText('Pick today or a later date.'),
    ).toBeVisible()
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: /^Done by/ })).toHaveFocus(),
    )
  },
}

/**
 * create.photos (FE-355): "Add photos", optional, with what photos are for;
 * no photos yet, and Continue works without any.
 */
export const Photos: Story = {
  decorators: [atStep('photos')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'Details' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        'Optional. Describe the job, and add photos if they help. Photos are public, so leave out house numbers and faces.',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Add photos' }),
    ).toBeVisible()
    await expect(canvas.queryByText(/of 10$/)).toBeNull()
  },
}

/** No photos: Continue goes straight on to timing and budget. */
export const PhotosContinueWithout: Story = {
  decorators: [atStep('photos')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Details' })
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await arrived(
      await canvas.findByRole('heading', { name: 'Timing and budget' }),
    )
  },
}

/** Phones: two photos picked, each with a preview and a remove button; "Step 3 of 5". */
export const PhotosWithPhotos: Story = {
  decorators: [atStep('photos')],
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Details' })
    await expect(canvas.getByText('Step 3 of 5 · Details')).toBeVisible()
    await expect(await storyVisibleMapHeight(canvasElement)).toBe(0)
    await userEvent.upload(photoLibrary(canvasElement), [
      await storyPng('tap.png', '#9ec5e8'),
      await storyPng('sink.png', '#f0c987'),
    ])
    await expect(
      await canvas.findByRole('button', { name: 'Photo 2' }),
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Photo 1' })).toBeVisible()
    await expect(canvas.getByText('2 of 10')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Remove photo 2' }),
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: /Continue/ })).toBeEnabled()
  },
}

/** A HEIC photo converting: Continue waits, saying why, then the photo shows. */
export const PhotosConvertingPhoto: Story = {
  decorators: [atStep('photos')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Details' })
    await userEvent.upload(photoLibrary(canvasElement), await storyHeicPhoto())
    await expect(await canvas.findByText('Converting photo…')).toBeVisible()
    await expect(
      await canvas.findByRole('button', { name: 'Converting photos…' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      await canvas.findByRole(
        'button',
        { name: 'Photo 1' },
        { timeout: 15_000 },
      ),
    ).toBeVisible()
    await expect(
      await canvas.findByRole('button', { name: 'Continue' }),
    ).toBeEnabled()
  },
}

/**
 * create.timingBudget, a saved draft with an amount (Ryan 22 Nov): Set a budget
 * is picked under the title that asks, the amount and what it's for show, and
 * Open budget folds them into the note. The accepted payment methods are asked either way.
 */
export const Budget: Story = {
  decorators: [atStep('timingBudget')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'Do you have a budget in mind?',
      }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('radio', { name: 'Set a budget' }),
    ).toBeChecked()
    await expect(await canvas.findByLabelText(/^Amount/)).toHaveValue(80)
    // Without Slashie Pro every budget is for the whole job (FE-603): no
    // "What’s it for?", with an amount typed.
    await expect(canvas.getByText('Your accepted payment method')).toBeVisible()
    await expect(canvas.queryByText('What’s it for?')).toBeNull()
    await expect(canvas.queryByRole('radio', { name: 'Per day' })).toBeNull()
    await userEvent.click(canvas.getByRole('radio', { name: 'Open budget' }))
    await expect(
      await canvas.findByText('Workers will quote their own price.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(canvas.queryByLabelText(/^Amount/)).toBeNull())
    await expect(canvas.getByText('Your accepted payment method')).toBeVisible()
  },
}

/** create.timingBudget with Slashie Pro: what the amount is for can be picked. */
export const BudgetUnitsWithPro: Story = {
  decorators: [atStep('timingBudget'), withPro],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByLabelText(/^Amount/)).toHaveValue(80)
    await userEvent.click(await canvas.findByRole('radio', { name: 'Per day' }))
    await expect(canvas.getByRole('radio', { name: 'Per day' })).toBeChecked()
  },
}

/**
 * A draft that kept a unit and the urgent mark (written while the account had
 * Pro) opened without Pro: neither is shown, so neither is posted.
 */
export const ReviewDropsProChoicesWithoutPro: Story = {
  decorators: [
    atStep('review', { ...answers, budgetUnit: 'per day', isUrgent: true }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'What workers will see' })
    await expect(canvas.getByText('£80 · Cash')).toBeVisible()
    await expect(canvas.getByText('Flexible')).toBeVisible()
    await expect(canvas.queryByText(/Urgent/)).toBeNull()
    await expect(canvas.queryByText(/a day/)).toBeNull()
  },
}

/** The same draft with Slashie Pro: the unit and Urgent are in the summary. */
export const ReviewKeepsProChoicesWithPro: Story = {
  decorators: [
    atStep('review', { ...answers, budgetUnit: 'per day', isUrgent: true }),
    withPro,
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'What workers will see' })
    await expect(await canvas.findByText('Flexible · Urgent')).toBeVisible()
    await expect(canvas.getByText(/£80 a day/)).toBeVisible()
  },
}

/** The two lines of the description that show are words, not the gap between them. */
export const ReviewShowsTwoLinesOfWords: Story = {
  decorators: [
    atStep('review', {
      ...answers,
      description:
        '<div>Fix the kitchen tap</div><div><br></div><div>Bring a washer</div>',
    }),
  ],
  play: async ({ canvasElement }) => {
    const words = await within(canvasElement).findByText(/Fix the kitchen tap/)
    await expect(words.innerText).toBe('Fix the kitchen tap\nBring a washer')
  },
}

/**
 * create.timingBudget on a new task: neither answer is picked and nothing shows
 * under them. Continue asks for one, brings the question into view, and stays
 * on the step.
 */
export const BudgetNotAnswered: Story = {
  decorators: [
    atStep('timingBudget', {
      ...answers,
      budgetMajor: '',
      budgetAnswered: false,
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', {
      name: 'Do you have a budget in mind?',
    })
    await expect(
      canvas.getByRole('radio', { name: 'Set a budget' }),
    ).not.toBeChecked()
    await expect(
      canvas.getByRole('radio', { name: 'Open budget' }),
    ).not.toBeChecked()
    await expect(canvas.queryByLabelText(/^Amount/)).toBeNull()
    await expect(canvas.queryByText('Your accepted payment method')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await expect(
      await canvas.findByText('Choose one to continue.'),
    ).toBeVisible()
    await waitFor(() =>
      expect(canvas.getByRole('radio', { name: 'Set a budget' })).toHaveFocus(),
    )
    // Open budget is a full answer: Continue then moves on to the review.
    await userEvent.click(canvas.getByRole('radio', { name: 'Open budget' }))
    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await arrived(
      await canvas.findByRole('heading', { name: 'What workers will see' }),
    )
  },
}

/**
 * create.review: what workers will see in one box, the exact address in another
 * that says who gets it, then Post task.
 */
export const Review: Story = {
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What workers will see' }),
    ).toBeVisible()
    await expect(canvas.getByText('Fix a leaking kitchen tap')).toBeVisible()
    const address = canvas.getByText('12 Example Street, London, SW1A 1AA')
    await expect(address).toBeVisible()
    const box = address.closest('[data-private-address]')
    await expect(box).toHaveTextContent(
      'Shared only with the worker you accept.',
    )
    await expect(box).not.toHaveTextContent('Fix a leaking kitchen tap')
    await expect(canvas.getByText('£80 · Cash')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Post task' }),
    ).toBeVisible()
  },
}

/** Each summary row goes back to the step that asks for it: when and budget share one. */
export const ReviewEditGoesBack: Story = {
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Edit Timing' }),
    )
    await arrived(
      await canvas.findByRole('heading', { name: 'Timing and budget' }),
    )
  },
}

/**
 * Steps arrive from the side you are heading to (Ryan 22 Nov): Continue
 * brings the next one in from the right, Back from the left, 200ms, and a
 * draft opening on a step moves nothing.
 */
export const StepsSlideTheWayYouGo: Story = {
  decorators: [atStep('photos')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'Details' })
    const arriving = () =>
      canvasElement.querySelector('[data-step-in]') as HTMLElement | null
    // Opened from a draft: nothing slides.
    await expect(arriving()).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: /Continue/ }))
    await canvas.findByRole('heading', { name: 'Timing and budget' })
    await expect(arriving()).toHaveAttribute('data-step-in', 'forward')
    const forward = getComputedStyle(arriving() as HTMLElement)
    await expect(forward.animationName).toBe('step-in-forward')
    await expect(forward.animationDuration).toBe('0.2s')

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    await canvas.findByRole('heading', { name: 'Details' })
    await expect(arriving()).toHaveAttribute('data-step-in', 'back')
    await expect(
      getComputedStyle(arriving() as HTMLElement).animationName,
    ).toBe('step-in-back')
  },
}

/** The exact address row's Edit goes to the location step, address kept. */
export const ReviewEditAddress: Story = {
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Edit Address' }),
    )
    await arrived(
      await canvas.findByRole('heading', { name: 'Where is the task?' }),
    )
    await expect(canvas.getByLabelText(/Address line 1/)).toHaveValue(
      '12 Example Street',
    )
  },
}

/** The details row's Edit opens the details step (description and photos). */
export const ReviewEditPhotos: Story = {
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('No photos')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Edit Details' }))
    await arrived(await canvas.findByRole('heading', { name: 'Details' }))
  },
}

/** The area row's Edit goes back to the map. */
export const ReviewEditArea: Story = {
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Edit Location' }),
    )
    // The map grows back to full screen and the card fades in.
    const heading = await canvas.findByRole('heading', {
      name: 'Where is the task?',
    })
    await waitFor(() => expect(heading).toBeVisible())
  },
}

/** Post task with no exact address: back to the location step, at the field, saying why. */
export const ReviewMissingAddress: Story = {
  decorators: [
    atStep('review', {
      ...answers,
      addressLine1: '',
      city: '',
      postcode: '',
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Post task' }))
    await arrived(
      await canvas.findByRole('heading', { name: 'Where is the task?' }),
    )
    await expect(
      canvas.getByText(
        'Some details are missing. We’ve taken you to the first one.',
      ),
    ).toBeVisible()
    const field = canvas.getByLabelText(/Address line 1/)
    await expect(field).toHaveAccessibleDescription(
      /Add the first line of the address\./,
    )
    await waitFor(() => expect(field).toHaveFocus(), { timeout: 2000 })
  },
}

/**
 * The email is checked before the first step (`create.verifyEmail`), so the
 * review has no email section of its own, even for an unverified account.
 * Post task still stops one (a guard in `submit`).
 */
export const ReviewEmailNotVerified: Story = {
  decorators: [atStep('review')],
  args: { emailVerified: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: 'What workers will see' }),
    ).toBeVisible()
    await expect(canvas.queryByText('Verify your email to post')).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: "I've verified" }),
    ).toBeNull()
    await expect(
      canvas.getByRole('button', { name: 'Post task' }),
    ).toBeEnabled()
  },
}

/** Post task without the confirmation: back to the map, where the notice opens. */
export const ReviewNeedsConfirmation: Story = {
  decorators: [atStep('review', { ...answers, acceptedProhibitedUse: false })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Post task' }),
    )
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
      { name: /Allowed tasks only/ },
    )
    await waitFor(() =>
      expect(
        within(dialog).getByText(
          'Tick the box to confirm this task is allowed.',
        ),
      ).toBeVisible(),
    )
  },
}

/** Press Start over, and answer the question it asks. */
async function answerStartOver(canvasElement: HTMLElement, answer: string) {
  const canvas = within(canvasElement)
  await userEvent.click(
    await canvas.findByRole('button', { name: 'Start over' }),
  )
  const dialog = await within(canvasElement.ownerDocument.body).findByRole(
    'dialog',
    { name: 'Start over?' },
  )
  await waitFor(() => expect(dialog).toBeVisible())
  await expect(dialog).toHaveAccessibleDescription(
    'This clears everything you’ve added to this task.',
  )
  await userEvent.click(within(dialog).getByRole('button', { name: answer }))
  await waitFor(() => expect(dialog).not.toBeVisible())
}

/** The review keeps the lines the editor wrote (FE-749). */
export const ReviewDescriptionLines: Story = {
  decorators: [
    atStep('review', {
      ...answers,
      description: 'Fix the tap<div>Bring a washer</div>',
    }),
  ],
  play: async ({ canvasElement }) => {
    const words = await within(canvasElement).findByText(/^Fix the tap/)
    await expect(words.innerText).toBe('Fix the tap\nBring a washer')
  },
}

/** Start over asks first; Keep editing keeps everything (FE-753). */
export const StartOverKept: Story = {
  decorators: [atStep('details')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await answerStartOver(canvasElement, 'Keep editing')
    await expect(canvas.getByLabelText(/Task title/)).toHaveValue(answers.title)
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Start over' })).toHaveFocus(),
    )
  },
}

/**
 * Start over clears the draft and the photos picked, and goes back to an unset
 * map. Its button is gone, so the focus goes to the step's title (FE-753).
 */
export const StartOver: Story = {
  decorators: [atStep('photos')],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Add photos' })
    await userEvent.upload(
      photoLibrary(canvasElement),
      await storyPng('tap.png', '#2f855a'),
    )
    const photo = await canvas.findByRole('button', { name: 'Photo 1' })
    const preview = photo.querySelector('img')?.src
    // A photo's preview is freed once the photo is let go.
    const freed = spyOn(URL, 'revokeObjectURL')
    await answerStartOver(canvasElement, 'Start over')
    await waitFor(() => expect(freed).toHaveBeenCalledWith(preview))
    await confirmAllowedTasks(canvasElement)
    // The map card rises in, so wait for it to finish fading in.
    const heading = await canvas.findByRole('heading', {
      name: 'Where is the task?',
    })
    await waitFor(() => expect(heading).toBeVisible())
    await waitFor(() =>
      expect(heading.closest('[tabindex="-1"]')).toHaveFocus(),
    )
    await expect(
      canvas.getByText('Move the map to set the area.'),
    ).toBeVisible()
    await expect(canvas.queryByText('We kept your unfinished task.')).toBeNull()
  },
}

/**
 * A photo that didn't upload: the pop-up stays until closed, and its button
 * opens the task's edit page (FE-749).
 */
export const PhotoNotUploaded: Story = {
  decorators: [
    atStep('photos'),
    withStoryApollo(
      photoFailingClient({
        CreateTask: {
          createTask: {
            id: 'story-task',
            title: answers.title,
            description: answers.description,
            categories: answers.categories,
            budget: null,
            paymentMethods: [],
            datetime: null,
            images: [],
            status: TaskStatus.Open,
            location: null,
            poster: null,
            quotes: [],
          },
        },
      }),
    ),
    withToastHost,
  ],
  beforeEach: signedInPoster,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Add photos' })
    await userEvent.upload(
      photoLibrary(canvasElement),
      await storyPng('tap.png', '#2f855a'),
    )
    await canvas.findByRole('button', { name: 'Photo 1' })
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }))
    await canvas.findByRole('heading', { name: 'When do you need it?' })
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }))
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Post task' }),
    )
    await expectAddPhotosPopUp(canvasElement, '/tasks/story-task/edit')
  },
}

/** zh-HK: the review in Traditional Chinese. */
export const ZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/create' } } },
  decorators: [atStep('review'), zhHk],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '檢查並發佈' }),
    ).toBeVisible()
    // The draft's "Plumbing", in Chinese (FE-755).
    await expect(canvas.getByText('水喉')).toBeVisible()
    await expect(canvas.getByRole('button', { name: '發佈任務' })).toBeVisible()
  },
}

/** iPhone SE (2nd and 3rd gen): the map, the question and the start of the address. */
export const LocationPhone: Story = phoneLocation('iphoneSe2')

/** iPhone SE (1st gen): the same, on the smallest screen. */
export const LocationSmallPhone: Story = phoneLocation('iphoneSe1')

/** iPhone 15. */
export const LocationLargePhone: Story = phoneLocation('iphone15')

/** zh-HK, iPhone SE (2nd and 3rd gen): the location step in Traditional Chinese. */
export const LocationPhoneZhHk: Story = {
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/tasks/create' } } },
  decorators: [fresh, zhHk],
  beforeEach: shareLocation,
  globals: { viewport: { value: 'iphoneSe2' } },
  play: async ({ canvasElement }) => {
    await confirmAllowedTasks(canvasElement, ALLOWED_TASKS_ZH_HK)
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { name: '任務在哪裡？' }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        '移動地圖，把圖釘放在工作地點附近。工作者只會看到這個大約位置，不會看到你的地址。',
      ),
    ).toBeVisible()
    await expect(
      canvas.getByText('只會在你接受報價後，分享給你選擇的工作者。'),
    ).toBeInTheDocument()
    const map = await storyVisibleMapHeight(canvasElement, /繼續/)
    await expect(map).toBe(Math.round(window.innerHeight * 0.4) - 16)
  },
}

/**
 * Form spacing (FE-481), details on desktop: the "kept your task" notice and the
 * fields are field groups, 20 apart; the title block is 8 and 24 above them; the
 * last field is 20 above Continue (48), with no line over the bar.
 */
export const SpacingDetails: Story = {
  ...desktop1280,
  decorators: [atStep('details')],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await within(canvasElement).findByRole('heading', {
      name: 'What needs doing?',
    })
    await expectStepFlowFrame(canvasElement)
  },
}

/**
 * Details on a phone: keyboard focus on a field or a suggestion chip stops
 * above the pinned Continue bar, not behind it (WCAG 2.4.11). `globals.css`
 * holds the page's `scroll-padding-bottom`, which stories do not load, so the
 * same rule is injected.
 */
export const DetailsFocusClearsBar: Story = {
  ...phone390,
  decorators: [
    atStep('details'),
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    const bar = canvas
      .getByRole('button', { name: /Continue/ })
      .closest('[data-step-flow-bar]') as HTMLElement
    await expect(await controlsUnderBar(bar, { max: 80 })).toEqual([])
  },
}

/**
 * The same with the keyboard up (390 by 500): the Description is tall, and a
 * field that is only partly visible when it takes focus is scrolled clear of the
 * pinned Continue bar, not left with its lower part under it.
 */
export const DetailsFocusClearsBarKeyboard: Story = {
  ...phone390Keyboard,
  decorators: [
    atStep('details'),
    (Story) => (
      <>
        <style>{STEP_FLOW_BAR_RULE}</style>
        <Story />
      </>
    ),
  ],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await expect(canvasElement.ownerDocument.defaultView?.innerHeight).toBe(500)
    const canvas = within(canvasElement)
    await canvas.findByRole('heading', { name: 'What needs doing?' })
    const bar = canvas
      .getByRole('button', { name: /Continue/ })
      .closest('[data-step-flow-bar]') as HTMLElement
    await expect(await controlsUnderBar(bar, { max: 80 })).toEqual([])
  },
}

/** The review step on a phone: the summary, then Post task. */
export const SpacingReviewPhone: Story = {
  ...phone390,
  decorators: [atStep('review')],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await within(canvasElement).findByRole('heading', {
      name: 'What workers will see',
    })
    await expectStepFlowFrame(canvasElement, { button: 'Post task' })
  },
}

/**
 * Page layout (R2, R3): the details step, the flow header on the logo line and
 * the form a 720 column left-aligned on it below lg; from lg the stepper rail
 * and the form panel fill the container.
 */
export const DetailsRules390: Story = {
  decorators: [atStep('details')],
  ...stepFlowRulesAt(390),
}

export const DetailsRules820: Story = {
  decorators: [atStep('details')],
  ...stepFlowRulesAt(820),
}

export const DetailsRules1024: Story = {
  decorators: [atStep('details')],
  ...stepFlowRulesAt(1024),
}

export const DetailsRules1366: Story = {
  decorators: [atStep('details')],
  ...stepFlowRulesAt(1366),
}

export const DetailsRules1920: Story = {
  decorators: [atStep('details')],
  ...stepFlowRulesAt(1920),
}

/**
 * R5: the location step's card on the map (its content on phones and tablets)
 * sits on the container line, under the flow header on the logo line.
 */
export const LocationRules390: Story = locationRulesAt(390)

export const LocationRules820: Story = locationRulesAt(820)

export const LocationRules1024: Story = locationRulesAt(1024)

export const LocationRules1366: Story = locationRulesAt(1366)

export const LocationRules1920: Story = locationRulesAt(1920)
