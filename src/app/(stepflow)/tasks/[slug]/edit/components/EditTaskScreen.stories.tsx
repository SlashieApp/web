import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client/core'
import type { TaskForEditQuery } from '@codegen/schema'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { throwError } from 'rxjs'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  expectAddPhotosPopUp,
  photoFailingClient,
  signedInPoster,
  withToastHost,
} from '@/app/(stepflow)/photoPopUp.testing'
import { stepFlowRulesAt } from '@/app/(stepflow)/stepFlowPageRules.testing'
import {
  desktop1280,
  expectGaps,
  expectStepFlowFrame,
  expectWidth,
  phone390,
  scrollStepToEnd,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import {
  storyDateInDays,
  storyHeicPhoto,
  withStoryApollo,
} from '@/app/(stepflow)/stepflowStoryHelpers'
import { withPopularCategories } from '@/app/(stepflow)/tasks/create/components/createTaskStoryFixtures'
import { taskLocationMapStyle } from '@/app/(stepflow)/tasks/create/components/layout/map/useTaskLocationMap'
import { storyTaskDetail } from '@/app/(task)/tasks/[slug]/helpers/taskDetailStoryFixtures'
import { LocaleProvider } from '@/i18n/LocaleProvider'
import { formSpace } from '@/theme/styles'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { boxOf, expectPx, lines } from '@/ui/PageContainer/pageLines.testing'

import { EditTaskScreen } from './EditTaskScreen'

type EditTask = NonNullable<TaskForEditQuery['task']>

/** The fixture task, due in a week (a past date can't be saved). */
const task = {
  ...storyTaskDetail(),
  images: [],
  datetime: { date: storyDateInDays(7), time: '14:00', type: 'EXACT' },
} as unknown as EditTask

/**
 * The edit form in the step-flow shell: create's sections on one page and
 * one Save. The status screens (why a task can't be edited) are
 * `Edit task/EditTaskStatus`.
 */
const meta = {
  title: 'Edit task/EditTaskScreen',
  component: EditTaskScreen,
  parameters: { layout: 'fullscreen' },
  decorators: [withPopularCategories()],
  args: {
    task,
    liveQuotes: 0,
    quotesWarning: false,
  },
} satisfies Meta<typeof EditTaskScreen>

export default meta
type Story = StoryObj<typeof meta>

/** edit.open: the task's title heads the form; Save at the bottom. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', {
        name: 'Mount bookshelf on living room wall',
      }),
    ).toBeVisible()
    await expect(canvas.getByLabelText(/Task title/)).toHaveValue(
      'Mount bookshelf on living room wall',
    )
    await expect(
      canvas.getByRole('button', { name: 'Save changes' }),
    ).toBeVisible()
  },
}

/**
 * Without Slashie Pro (FE-603): a whole-job task is offered no units.
 * "Mark as urgent" is shown locked.
 */
export const NoProChoicesWithoutPro: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByLabelText(/^Amount/)
    await expect(canvas.queryByText('What’s it for?')).toBeNull()
    const urgent = canvas.getByRole('checkbox', { name: /Mark as urgent/ })
    await expect(urgent).toBeDisabled()
    await expect(
      canvasElement.querySelector('[data-urgent-lock]'),
    ).not.toBeNull()
  },
}

/**
 * A task posted with a unit and marked urgent while the account had Pro,
 * edited without it: it keeps its unit or goes back to Whole job (no other
 * unit is offered), and the urgent mark shows so it can come off.
 */
export const KeepsItsProChoicesWithoutPro: Story = {
  args: {
    task: {
      ...task,
      isUrgent: true,
      budget: {
        amount: 25,
        currency: 'GBP',
        unit: 'PER_HOUR',
        customUnit: null,
      },
    } as unknown as EditTask,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const units = await canvas.findByRole('radiogroup', {
      name: 'What’s it for?',
    })
    await expect(within(units).getAllByRole('radio')).toHaveLength(2)
    await expect(
      within(units).getByRole('radio', { name: 'Per hour' }),
    ).toBeChecked()
    await expect(
      within(units).getByRole('radio', { name: 'Whole job' }),
    ).not.toBeChecked()
    await expect(canvas.queryByRole('radio', { name: 'Other' })).toBeNull()
    const urgent = canvas.getByRole('checkbox', { name: /Mark as urgent/ })
    await expect(urgent).toBeChecked()
    await userEvent.click(urgent)
    await expect(urgent).not.toBeChecked()
  },
}

/** Location: the area workers see, then the private exact address with its hint. */
export const OpenLocation: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const address = await canvas.findByLabelText(/Address line 1/)
    await expect(address).toHaveValue('12 Example Street')
    await expect(canvas.getByLabelText(/^City/)).toHaveValue('London')
    await expect(canvas.getByLabelText(/Postcode/)).toHaveValue('SW1A 1AA')
    await expect(address).toHaveAccessibleDescription(
      'Shared only with the worker you accept.',
    )
    await expect(
      canvas.getByText(
        /^(Workers will see: .+|Move the map to set the area\.)$/,
      ),
    ).toBeVisible()
  },
}

/**
 * The map looks and works like create's (FE-356): the same Mapbox style
 * (not Mapbox's colourful streets), the floating search bar and locate-me.
 */
export const OpenMapLikeCreate: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('textbox', {
        name: 'Search for your task location',
      }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Use current location' }),
    ).toBeVisible()
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-map-style]')).toHaveAttribute(
        'data-map-style',
        taskLocationMapStyle('light'),
      ),
    )
    canvasElement
      .querySelector('[data-map-style]')
      ?.scrollIntoView({ block: 'center' })
  },
}

/** Location denied: locate-me says so under the map, as create does. */
export const LocateUnavailable: Story = {
  beforeEach: () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (
          _found: PositionCallback,
          failed: PositionErrorCallback,
        ) => failed({ code: 1 } as GeolocationPositionError),
      },
    })
    return () => {
      Reflect.deleteProperty(navigator, 'geolocation')
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Use current location' }),
    )
    await expect(
      await canvas.findByText(
        'We couldn’t get your location. Search or drag the map instead.',
      ),
    ).toBeVisible()
  },
}

/** edit.openWithQuotes: workers who quoted aren't told about changes. */
export const OpenWithQuotes: Story = {
  args: { liveQuotes: 2, quotesWarning: true },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        '2 workers have already quoted. They won’t be told about your changes, so message them if something important changes.',
      ),
    ).toBeVisible()
  },
}

/** A HEIC photo converting: Save waits, saying why, then the photo shows. */
export const SaveWaitsForPhoto: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Save changes' })
    const library = canvasElement.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )
    if (!library) throw new Error('No library input')
    await userEvent.upload(library, await storyHeicPhoto())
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
      await canvas.findByRole('button', { name: 'Save changes' }),
    ).toBeEnabled()
  },
}

/**
 * Saved, but the new photo didn't upload: the pop-up stays until closed, and
 * its button brings the poster back here (FE-749).
 */
export const PhotoNotUploaded: Story = {
  decorators: [withStoryApollo(photoFailingClient()), withToastHost],
  beforeEach: signedInPoster,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Save changes' })
    const library = canvasElement.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )
    const picture = document.createElement('canvas')
    picture.width = 120
    picture.height = 90
    picture.getContext('2d')?.fillRect(0, 0, 120, 90)
    const png = await new Promise<Blob | null>((resolve) =>
      picture.toBlob(resolve, 'image/png'),
    )
    if (!library || !png) throw new Error('No library input or picture')
    await userEvent.upload(
      library,
      new File([png], 'tap.png', { type: 'image/png' }),
    )
    await canvas.findByRole('button', { name: 'Photo 1' })
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }))
    await expectAddPhotosPopUp(canvasElement, '/tasks/task-detail-story-1/edit')
  },
}

/**
 * The connection drops at Save, pressed from the foot of the form: why it
 * failed is up top, so it comes into view (FE-746).
 */
export const SaveFailedComesIntoView: Story = {
  ...phone390,
  decorators: [
    withStoryApollo(
      new ApolloClient({
        cache: new InMemoryCache(),
        link: new ApolloLink(() =>
          throwError(() => new TypeError('Network request failed')),
        ),
      }),
    ),
  ],
  beforeEach: signedInPoster,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const title = await canvas.findByLabelText(/Task title/)
    await userEvent.type(title, ' soon')
    await scrollStepToEnd(title)
    await expect(title.getBoundingClientRect().bottom).toBeLessThan(0)
    const save = canvas.getByRole('button', { name: 'Save changes' })
    await userEvent.click(save)
    const reason = await canvas.findByRole('alert')
    await expect(reason).toHaveTextContent('We couldn’t save your changes.')
    const line = reason.getBoundingClientRect()
    await expect(line.top).toBeGreaterThanOrEqual(0)
    await expect(line.bottom).toBeLessThan(save.getBoundingClientRect().top)
  },
}

/** Save with a missing title: the message sits under the field and up top. */
export const SaveNeedsFixing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.clear(await canvas.findByLabelText(/Task title/))
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }))
    await expect(await canvas.findByText('Add a title.')).toBeVisible()
    await expect(
      canvas.getByText('Some details need fixing. We’ve highlighted them.'),
    ).toBeVisible()
    // The field has the focus, and the line up top does not pull away from it.
    await expect(canvas.getByLabelText(/Task title/)).toHaveFocus()
  },
}

/** Close with changes asks before throwing them away. */
export const DiscardChanges: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.type(await canvas.findByLabelText(/Task title/), ' today')
    await userEvent.click(
      canvas.getByRole('link', { name: 'Close and go back to the task' }),
    )
    // The dialog animates in; under a full test run that can take a while.
    const dialog = within(canvasElement.ownerDocument.body)
    await waitFor(
      () => expect(dialog.getByText('Discard your changes?')).toBeVisible(),
      { timeout: 5000 },
    )
    await expect(
      dialog.getByRole('button', { name: 'Keep editing' }),
    ).toBeVisible()
    // The one sentence is the dialog's description, so it is read on opening.
    await expect(
      dialog.getByRole('dialog', { name: 'Discard your changes?' }),
    ).toHaveAccessibleDescription('Your changes to this task won’t be saved.')
  },
}

/** zh-HK. */
export const ZhHk: Story = {
  parameters: {
    nextjs: { navigation: { pathname: '/zh-hk/tasks/task-1/edit' } },
  },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', { name: '儲存變更' }),
    ).toBeVisible()
  },
}

/** Phones: status and the guest view above the form, Save at the bottom. */
export const Phone: Story = {
  args: { liveQuotes: 1, quotesWarning: true },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('link', { name: /See it as workers do/ }),
    ).toHaveAttribute('href', '/tasks/task-detail-story-1/preview')
    await expect(
      canvas.getByRole('button', { name: 'Save changes' }),
    ).toBeVisible()
  },
}

/**
 * The groups are sections of a long form: the title is 12 above its first field,
 * the sections 32 apart, and no line is drawn between them.
 */
async function expectEditSections(canvasElement: HTMLElement) {
  const sections = [
    ...canvasElement.querySelectorAll('section[aria-labelledby]'),
  ] as HTMLElement[]
  await expect(sections).toHaveLength(5)
  await expectGaps(sections, formSpace.sectionGap)
  for (const section of sections) {
    const [title, fields] = [...section.children]
    await expect(gapBelow(title as Element, fields as Element)).toBe(
      formSpace.sectionTitleToField,
    )
    await expect(getComputedStyle(section).borderTopWidth).toBe('0px')
  }
  // The fields inside a section are 20 apart: the Location group has three blocks.
  const location = sections[2] as HTMLElement
  const blocks = [...(location.lastElementChild as HTMLElement).children]
  await expect(blocks.length).toBeGreaterThanOrEqual(3)
  await expectGaps(blocks, formSpace.fieldGap)
}

/**
 * Form spacing (FE-481), desktop: the title, the description 8 under it, the
 * first group 24 under that; the groups are sections (32 apart, each title 12
 * above its first field, no lines); the last field is 20 above Save changes (48).
 */
export const Spacing: Story = {
  ...desktop1280,
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await within(canvasElement).findByLabelText(/Task title/)
    await expectEditSections(canvasElement)
    await expectStepFlowFrame(canvasElement, { button: 'Save changes' })
  },
}

/** The same on a phone, with the quotes warning: a field group 20 above the sections. */
export const SpacingPhone: Story = {
  ...phone390,
  args: { liveQuotes: 2, quotesWarning: true },
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await within(canvasElement).findByLabelText(/Task title/)
    await expectEditSections(canvasElement)
    await expectStepFlowFrame(canvasElement, { button: 'Save changes' })
  },
}

/**
 * Page layout (R2, R3): the flow header on the logo line, the step a 720 column
 * left-aligned on it below lg, and the rail and the panel filling the container
 * from lg.
 */
/**
 * Below lg the status and the guest view are one row above the form: its
 * content is on the logo line and ends on the menu line.
 */
function rulesWithBarAt(width: number): Story {
  const rules = stepFlowRulesAt(width, /^save/i)
  return {
    ...rules,
    play: async (context) => {
      await rules.play(context)
      const { logo, menu } = lines(context.canvasElement)
      const preview = context.canvasElement.querySelector('a[href$="/preview"]')
      await expect(preview, 'the guest view link').not.toBeNull()
      const bar = (preview as Element).parentElement as Element
      expectPx(boxOf(bar.firstElementChild as Element).left, logo)
      expectPx(boxOf(preview as Element).right, menu)
    },
  }
}

export const Rules390: Story = rulesWithBarAt(390)

export const Rules820: Story = rulesWithBarAt(820)

export const Rules1024: Story = {
  ...stepFlowRulesAt(1024, /^save/i),
}

export const Rules1366: Story = {
  ...stepFlowRulesAt(1366, /^save/i),
}

export const Rules1920: Story = {
  ...stepFlowRulesAt(1920, /^save/i),
}
