import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { viewportAt } from '@/ui/PageContainer/pageLines.testing'

import { withWorkersStory } from '../workersStoryDecorator'
import { WorkersSearchBar } from './WorkersSearchBar'

/**
 * Worker search bar. Desktop is one row (area, skills, distance, identity
 * toggle, Search); phones get the area field and a Filters button that opens
 * the filters drawer. `stuck` is the docked look once it pins to the top.
 */
const meta = {
  title: 'Workers/WorkersSearchBar',
  component: WorkersSearchBar,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof WorkersSearchBar>

export default meta
type Story = StoryObj<typeof meta>

/** Desktop, no filters: area, skills, distance slider, identity toggle and Search in one row. */
export const Default: Story = {
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', { name: 'Search' }),
    ).toBeVisible()
  },
}

/** Search turns green while there is something new to search for, then rests again (FE-697). */
export const SearchLightsUp: Story = {
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const search = await canvas.findByRole('button', { name: 'Search' })
    const colour = () => getComputedStyle(search).backgroundColor
    const resting = colour()
    const words = canvas.getByRole('searchbox', {
      name: 'Filter workers by skill or name',
    })
    await userEvent.type(words, 'plumbing')
    await waitFor(() => expect(colour()).not.toBe(resting))
    await userEvent.click(search)
    await waitFor(() => expect(colour()).toBe(resting))
    await expect(words).toHaveValue('plumbing')
  },
}

/** Desktop with filters applied: skills text, identity toggle on and a 25 mile radius. */
export const FiltersApplied: Story = {
  decorators: [
    withWorkersStory({
      searchText: 'plumbing',
      verifiedOnly: true,
      radiusMiles: 25,
    }),
  ],
}

/** Desktop, docked to the top of the page: square edges and no shadow. */
export const Stuck: Story = {
  args: { stuck: true },
  decorators: [withWorkersStory()],
}

/** Phone, no filters: the area field and a secondary Filters button. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', {
        name: 'Open filters',
      }),
    ).toBeVisible()
  },
}

/** Phone with filters applied: the Filters button turns primary and counts them for screen readers. */
export const PhoneFiltersApplied: Story = {
  globals: { viewport: { value: 'mobile1' } },
  decorators: [
    withWorkersStory({
      searchText: 'plumbing',
      verifiedOnly: true,
      radiusMiles: 25,
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', {
        name: 'Open filters, 3 active',
      }),
    ).toBeVisible()
  },
}

/** Phone, docked to the top of the page. */
export const PhoneStuck: Story = {
  globals: { viewport: { value: 'mobile1' } },
  args: { stuck: true },
  decorators: [withWorkersStory()],
}

/** The narrowest phone: the magnifier makes way, so the place name fits. */
export const Phone320: Story = {
  ...viewportAt(320),
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const field = await within(canvasElement).findByRole('searchbox')
    await expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth)
    await expect(
      canvasElement.querySelector('[data-area-magnifier]'),
    ).not.toBeVisible()
  },
}

/** A tablet: two rows, the two fields over the distance, Verified and Search. */
export const TwoRows: Story = {
  ...viewportAt(768),
  decorators: [withWorkersStory()],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const search = await canvas.findByRole('button', { name: 'Search' })
    // Only one of the two forms is there for a screen reader.
    await expect(canvas.queryByRole('button', { name: /filters/ })).toBeNull()
    const words = canvas.getByRole('searchbox', {
      name: 'Filter workers by skill or name',
    })
    await expect(search.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      words.getBoundingClientRect().bottom,
    )
  },
}
