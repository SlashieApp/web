import { Box } from '@chakra-ui/react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { LocaleProvider } from '@/i18n/LocaleProvider'

import { withStoryApollo } from '../storyApollo'
import { storyPhoto } from '../workersStoryFixtures'
import {
  WORK_PHOTO_ATTR,
  WorkerSearchCard,
  type WorkerSearchCardProps,
} from './WorkerSearchCard'

/**
 * Directory card, led by the person: a round photo or their initials, the
 * name, the rating and how far away they are, then what they do. Only a worker
 * with photos of their work gets a tall card. Everything but the id, name and
 * link is optional.
 */
const meta = {
  title: 'Workers/WorkerSearchCard',
  component: WorkerSearchCard,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [withStoryApollo],
  render: (args) => (
    <Box maxW="380px">
      <WorkerSearchCard {...args} />
    </Box>
  ),
} satisfies Meta<WorkerSearchCardProps>

export default meta

type Story = StoryObj<typeof meta>

const workPhoto = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(`[${WORK_PHOTO_ATTR}]`)

/** Verified worker with rating, distance, experience, area and more than three skills ("+2"). */
export const Default: Story = {
  args: {
    workerId: 'worker-1',
    name: 'Tom H.',
    verified: true,
    subtitle: 'Handyman · Furniture assembly',
    ratingLabel: '4.9 (128)',
    distanceLabel: '1.2 miles away',
    experienceLabel: '5 yrs exp',
    serviceAreaLabel: 'Southwark & Lambeth',
    skills: ['Assembly', 'Mounting', 'Flat-pack', 'Painting', 'Repairs'],
    profileHref: '/profile/user-1',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The person leads: the name, then the rating and the distance, and all of
    // it before what they do.
    const follows = (first: Element, second: Element) =>
      expect(
        first.compareDocumentPosition(second) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    const rating = canvas.getByRole('img', { name: /4\.9 \(128\)/ })
    const distance = canvas.getByText('1.2 miles away')
    await follows(canvas.getByText('Tom H.'), rating)
    await follows(rating, distance)
    await follows(distance, canvas.getByText('Handyman · Furniture assembly'))
    // Nobody gets a picture area they have no picture for.
    await expect(workPhoto(canvasElement)).toBeNull()
    // The tick sits beside the name, not on the photo (FE-655).
    const tick = canvas.getByRole('img', { name: 'Verified' })
    await expect(tick).toBeVisible()
    const name = canvas.getByText('Tom H.')
    const nameBox = name.getBoundingClientRect()
    const tickBox = tick.getBoundingClientRect()
    await expect(tickBox.left).toBeGreaterThanOrEqual(nameBox.right - 1)
    await expect(Math.abs(tickBox.top - nameBox.top)).toBeLessThan(
      nameBox.height,
    )
  },
}

/** Verified, in Traditional Chinese on a phone: the tick reads 已驗證 (FE-655). */
export const VerifiedZhPhone: Story = {
  args: { ...Default.args },
  globals: { viewport: { value: 'mobile1' } },
  parameters: { nextjs: { navigation: { pathname: '/zh-hk/workers' } } },
  decorators: [
    (Story) => (
      <LocaleProvider>
        <Story />
      </LocaleProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('img', { name: '已驗證' }),
    ).toBeVisible()
  },
}

/**
 * The name is the one link and covers the whole card; Report is a button
 * beside it, not inside it, and a press on it does not open the profile.
 */
export const OneLinkAndReport: Story = {
  args: { ...Default.args },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const links = canvas.getAllByRole('link')
    await expect(links).toHaveLength(1)
    await expect(links[0]).toHaveAccessibleName('Tom H.')
    await expect(links[0]).toHaveAttribute('href', '/profile/user-1')
    const report = canvas.getByRole('button', { name: 'More actions' })
    await expect(report.closest('a')).toBeNull()
    await expect(report.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      44,
    )
    const card = canvasElement.querySelector('[data-worker-card]') as Element
    const box = card.getBoundingClientRect()
    const at = (x: number, y: number) =>
      document.elementFromPoint(box.left + x, box.top + y)
    // Every corner of the card is the link; the ⋮ button is itself.
    for (const [x, y] of [
      [6, 6],
      [6, box.height - 6],
      [box.width - 6, box.height - 6],
      [box.width / 2, box.height / 2],
    ] as const) {
      await expect(at(x, y)).toBe(links[0])
    }
    const dots = report.getBoundingClientRect()
    await expect(
      report.contains(
        document.elementFromPoint(
          dots.left + dots.width / 2,
          dots.top + dots.height / 2,
        ),
      ),
    ).toBe(true)
    // By keyboard: the person first, with a ring round the card, then Report.
    await userEvent.tab()
    await expect(links[0]).toHaveFocus()
    await expect(getComputedStyle(links[0], '::after').outlineStyle).toBe(
      'solid',
    )
    await userEvent.tab()
    await expect(report).toHaveFocus()
  },
}

/** Photos of their work: a tall card with the first one on top. */
export const WithWorkPhoto: Story = {
  args: {
    ...Default.args,
    workerId: 'worker-work-photo',
    name: 'Sofia Lindqvist',
    avatarUrl: storyPhoto(280),
    workPhotoUrl: storyPhoto(200),
  },
  play: async ({ canvasElement }) => {
    const photo = within(canvasElement).getByRole('img', {
      name: 'Work by Sofia Lindqvist',
    })
    await expect(photo.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      within(canvasElement).getByRole('heading').getBoundingClientRect().top,
    )
  },
}

/** A photo that will not load leaves the plain card, not an empty picture. */
export const WorkPhotoFails: Story = {
  args: {
    ...Default.args,
    workerId: 'worker-broken-photo',
    workPhotoUrl: 'data:image/png;base64,broken',
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(workPhoto(canvasElement)).toBeNull())
    await expect(within(canvasElement).getByText('Tom H.')).toBeVisible()
  },
}

/** Has a profile photo: it takes the place of the initials. */
export const WithPhoto: Story = {
  args: {
    ...Default.args,
    workerId: 'worker-photo',
    name: 'Maya Okafor',
    avatarUrl: storyPhoto(150),
  },
}

/** Unverified with no rating yet: no check marks, and the distance on its own. */
export const NoReviewsYet: Story = {
  args: {
    ...Default.args,
    name: 'Priya Anand',
    verified: false,
    ratingLabel: null,
    experienceLabel: '2 yrs exp',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('img', { name: 'Verified' })).toBeNull()
    await expect(canvas.queryByRole('img', { name: /rating/i })).toBeNull()
    await expect(canvas.getByText('1.2 miles away')).toBeVisible()
  },
}

/** No service area set: the area line reads "Service area not set". */
export const NoServiceArea: Story = {
  args: {
    workerId: 'worker-2',
    name: 'Priya Anand',
    verified: false,
    subtitle: '2 yrs experience',
    serviceAreaLabel: null,
    skills: ['Cleaning'],
    profileHref: '/profile/user-2',
  },
}

/** Long name, subtitle, area and skill names clamp or wrap instead of overflowing. */
export const LongText: Story = {
  args: {
    workerId: 'worker-long',
    name: 'Bartholomew Featherstonehaugh-Montgomery',
    verified: true,
    subtitle:
      'Furniture assembly, wall mounting, small repairs, painting and a lot more across the whole of North London',
    ratingLabel: '4.8 (1204)',
    distanceLabel: '12.4 miles away',
    experienceLabel: '15 yrs exp',
    serviceAreaLabel:
      'Camden, Islington, Haringey, Hackney, Barnet and Enfield (~15 miles)',
    skills: [
      'Furniture assembly and disassembly',
      'Wall mounting',
      'Painting and decorating',
      'Small repairs',
    ],
    profileHref: '/profile/user-long',
  },
}

/** Only the required fields: no subtitle, rating, distance, experience or skills. */
export const Minimal: Story = {
  args: {
    workerId: 'worker-minimal',
    name: 'Sam',
    profileHref: '/profile/user-minimal',
  },
}

/** BE-130: a worker on Unlimited with a title: a pill under the person. */
export const WithTitle: Story = {
  args: {
    ...Default.args,
    workerId: 'worker-title',
    title: 'Plumber',
  },
  play: async ({ canvasElement }) => {
    const pill = canvasElement.querySelector('[data-worker-title]')
    await expect(pill).toHaveTextContent('Plumber')
    // Under the name, before the headline.
    const name = within(canvasElement).getByRole('heading', { name: 'Tom H.' })
    const headline = within(canvasElement).getByText(
      'Handyman · Furniture assembly',
    )
    await expect(
      name.compareDocumentPosition(pill as Element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await expect(
      (pill as Element).compareDocumentPosition(headline) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  },
}

/** No title: no pill (everyone here is a worker, so no "Worker" either). */
export const WithoutTitle: Story = {
  args: { ...Default.args, workerId: 'worker-no-title' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-worker-title]')).toBeNull()
    await expect(canvasElement.querySelector('[data-worker-pro]')).toBeNull()
  },
}

/**
 * Slashie Pro (FE-580): a plum "Pro" badge beside the title pill, read out as
 * "Slashie Pro". A long title shortens; the badge never does.
 */
export const ProWithTitle: Story = {
  args: {
    ...Default.args,
    workerId: 'worker-pro',
    title: 'Plumber',
    pro: true,
  },
  play: async ({ canvasElement }) => {
    const pro = within(canvasElement).getByLabelText('Slashie Pro')
    await expect(pro).toHaveTextContent('Pro')
    await expect(pro).toHaveAttribute('data-worker-pro')
    const title = canvasElement.querySelector('[data-worker-title]')
    // Same row, after the title.
    await expect(title?.parentElement).toBe(pro.parentElement)
    await expect(
      (title as Element).compareDocumentPosition(pro) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  },
}

/** Slashie Pro with no title picked: the badge sits alone in the title's row. */
export const ProWithoutTitle: Story = {
  args: { ...Default.args, workerId: 'worker-pro-no-title', pro: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-worker-title]')).toBeNull()
    await expect(
      within(canvasElement).getByLabelText('Slashie Pro'),
    ).toBeVisible()
  },
}

/**
 * A long title next to Pro on the smallest phone (a card 288 wide): the title
 * truncates and the badge stays whole.
 */
export const ProWithLongTitle: Story = {
  render: (args) => (
    <Box w="288px">
      <WorkerSearchCard {...args} />
    </Box>
  ),
  args: {
    ...Default.args,
    workerId: 'worker-pro-long',
    title: 'Electrician and smart home installer',
    pro: true,
  },
  play: async ({ canvasElement }) => {
    const pro = within(canvasElement).getByLabelText('Slashie Pro')
    await expect(pro.scrollWidth).toBeLessThanOrEqual(pro.clientWidth + 1)
    const row = pro.parentElement as HTMLElement
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 1)
    // The title ends in "…" inside its padding, and is still read in full.
    const title = canvasElement.querySelector('[data-worker-title]') as Element
    const text = title.firstElementChild as HTMLElement
    await expect(getComputedStyle(text).textOverflow).toBe('ellipsis')
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth)
    await expect(title).toHaveTextContent(
      'Electrician and smart home installer',
    )
  },
}
