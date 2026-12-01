import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import { withSession } from '@/app/(auth)/helpers/authStoryDecorator'
import { storyAvatarUrl, storyMe } from '@/app/(auth)/helpers/authStoryFixtures'
import {
  desktop1280,
  expectWidth,
  phone390,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { formSpace } from '@/theme/styles'
import { gapBelow, heightOf } from '@/ui/FormField/formGap.testing'

import { ProfilePhotoCard } from './ProfilePhotoCard'

const meta = {
  title: 'Dashboard/Profile/ProfilePhotoCard',
  component: ProfilePhotoCard,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ProfilePhotoCard>

export default meta
type Story = StoryObj<typeof meta>

/** Picks a file through a hidden input, as the file picker (or camera) would. */
function pickFile(
  canvasElement: HTMLElement,
  file: File,
  selector = 'input[type="file"]:not([capture])',
) {
  const input = canvasElement.querySelector(selector)
  if (!input) throw new Error('File input not found')
  fireEvent.change(input, { target: { files: [file] } })
}

/** No photo yet, with a mouse: initials and one Upload photo button that opens the file picker. */
export const NoPhoto: Story = {
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Upload photo' }),
    ).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: 'Take photo' }),
    ).toBeNull()
  },
}

/** Taps Upload photo, then the drawer's Take photo; returns the camera dialog. */
async function openCamera(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(
    await within(canvasElement).findByRole('button', { name: 'Upload photo' }),
  )
  const drawer = await body.findByRole('dialog', { name: 'Add a photo' })
  await userEvent.click(
    within(drawer).getByRole('button', { name: 'Take photo' }),
  )
  return body.findByRole('dialog', { name: 'Take a photo' })
}

/** Phones and tablets: Upload photo opens our front camera (mirrored); closing it goes back to the button. */
export const TouchScreen: Story = {
  decorators: [withSession({ me: storyMe() })],
  parameters: { touchScreen: true },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const camera = await openCamera(canvasElement)
    await waitFor(() =>
      expect(
        within(camera).getByRole('button', { name: 'Take photo' }),
      ).not.toHaveAttribute('aria-disabled'),
    )
    await expect(
      getComputedStyle(camera.querySelector('video') as HTMLElement).transform,
    ).toBe('matrix(-1, 0, 0, 1, 0, 0)')
    await userEvent.click(
      within(camera).getByRole('button', { name: 'Close camera' }),
    )
    await waitFor(() =>
      expect(
        within(canvasElement.ownerDocument.body).queryByRole('dialog'),
      ).toBeNull(),
    )
    await waitFor(() =>
      expect(
        within(canvasElement).getByRole('button', { name: 'Upload photo' }),
      ).toHaveFocus(),
    )
  },
}

/** Camera blocked: the browser's own front camera is offered; its shot is checked like a picked file. */
export const TouchBrowserCamera: Story = {
  decorators: [withSession({ me: storyMe() })],
  parameters: { touchScreen: true, camera: 'blocked' },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const camera = await openCamera(canvasElement)
    await userEvent.click(
      await within(camera).findByRole('button', {
        name: "Use your browser's camera",
      }),
    )
    await waitFor(() =>
      expect(
        within(canvasElement.ownerDocument.body).queryByRole('dialog'),
      ).toBeNull(),
    )
    await expect(canvasElement.querySelector('input[capture]')).toHaveAttribute(
      'capture',
      'user',
    )
    pickFile(
      canvasElement,
      new File([new ArrayBuffer(15 * 1024 * 1024 + 1)], 'selfie.jpg', {
        type: 'image/jpeg',
      }),
      'input[capture]',
    )
    await expect(
      await within(canvasElement).findByText('Image must be 15 MB or smaller.'),
    ).toBeVisible()
  },
}

/** A photo is saved: the button reads Replace photo. */
export const WithPhoto: Story = {
  decorators: [
    withSession({
      me: storyMe({ profile: { avatarUrl: storyAvatarUrl('SC') } }),
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', {
        name: 'Replace photo',
      }),
    ).toBeVisible()
  },
}

/** A file that is not a supported image type is refused before any upload. */
export const WrongFileType: Story = {
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Upload photo' })
    pickFile(
      canvasElement,
      new File(['not an image'], 'cv.pdf', { type: 'application/pdf' }),
    )
    // Announced as well as drawn: a screen reader user hears the refusal.
    const alert = await within(canvasElement).findByRole('alert')
    await expect(alert).toHaveTextContent(
      'Use a JPG, PNG, WebP, HEIC, or AVIF image.',
    )
    await expect(alert).toBeVisible()
  },
}

/** An image over 15 MB is refused before any upload. */
export const FileTooLarge: Story = {
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: 'Upload photo' })
    pickFile(
      canvasElement,
      new File([new ArrayBuffer(15 * 1024 * 1024 + 1)], 'huge.png', {
        type: 'image/png',
      }),
    )
    await expect(
      await within(canvasElement).findByText('Image must be 15 MB or smaller.'),
    ).toBeVisible()
  },
}

/**
 * The card is a title, its sentence and one field: the sentence 8 under the
 * title, the photo row 24 under that, the button 48 tall (the editor's main
 * button) with the hint 4 under it, and a refused file's reason 4 under the row.
 */
async function expectCard(canvasElement: HTMLElement, button: string) {
  const canvas = within(canvasElement)
  const upload = await canvas.findByRole('button', { name: button })
  const card = canvasElement.querySelector('#profile-photo') as HTMLElement
  const [header, field] = [
    ...(card.firstElementChild as HTMLElement).children,
  ] as [HTMLElement, HTMLElement]
  const [title, sentence] = [...header.children]
  await expect(title).toHaveTextContent('Profile photo')
  await expect(gapBelow(title as Element, sentence as Element)).toBe(
    formSpace.titleToSubtitle,
  )
  await expect(gapBelow(header, field)).toBe(formSpace.headerToBody)
  await expect(heightOf(upload)).toBe(formSpace.controlHeight)
  const hint = canvas.getByText('JPG, PNG, WebP, HEIC, or AVIF. Up to 15 MB.')
  await expect(gapBelow(upload, hint)).toBe(formSpace.controlToHelper)
  return { card, field }
}

/** A saved photo, wide: the card on the spacing system. */
export const Spacing: Story = {
  ...desktop1280,
  decorators: [
    withSession({
      me: storyMe({ profile: { avatarUrl: storyAvatarUrl('SC') } }),
    }),
  ],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 1280)
    await expectCard(canvasElement, 'Replace photo')
  },
}

/** No photo yet, at 390: the same gaps, the card sits flush on the page. */
export const SpacingPhone: Story = {
  ...phone390,
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    expectWidth(canvasElement, 390)
    await expectCard(canvasElement, 'Upload photo')
  },
}

/** A refused file: its reason is 4 under the photo row, on the line a helper uses. */
export const ErrorSpacing: Story = {
  ...desktop1280,
  decorators: [withSession({ me: storyMe() })],
  play: async ({ canvasElement }) => {
    const { field } = await expectCard(canvasElement, 'Upload photo')
    pickFile(
      canvasElement,
      new File([new ArrayBuffer(15 * 1024 * 1024 + 1)], 'huge.png', {
        type: 'image/png',
      }),
    )
    const reason = await within(canvasElement).findByText(
      'Image must be 15 MB or smaller.',
    )
    await expect(reason.parentElement).toBe(field)
    await expect(gapBelow(field.firstElementChild as Element, reason)).toBe(
      formSpace.controlToHelper,
    )
  },
}

/**
 * Bare, as the edit drawer renders it: just the editor, no card, heading or
 * sentence. The photo row is the first thing; the button is 48 with the hint 4
 * under it, and a refused file's reason sits 4 under the row.
 */
export const Bare: Story = {
  args: { bare: true },
  decorators: [
    withSession({
      me: storyMe({ profile: { avatarUrl: storyAvatarUrl('SC') } }),
    }),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const replace = await canvas.findByRole('button', {
      name: 'Replace photo',
    })
    await expect(canvasElement.querySelector('#profile-photo')).toBeNull()
    await expect(canvas.queryByRole('heading')).toBeNull()
    await expect(
      canvas.queryByText(
        'A clear photo helps customers and workers trust your profile.',
      ),
    ).toBeNull()
    await expect(heightOf(replace)).toBe(formSpace.controlHeight)
    const hint = canvas.getByText('JPG, PNG, WebP, HEIC, or AVIF. Up to 15 MB.')
    await expect(gapBelow(replace, hint)).toBe(formSpace.controlToHelper)

    pickFile(
      canvasElement,
      new File([new ArrayBuffer(15 * 1024 * 1024 + 1)], 'huge.png', {
        type: 'image/png',
      }),
    )
    const reason = await canvas.findByText('Image must be 15 MB or smaller.')
    // The reason is in the editor, after the photo row, 4 under it.
    const row = reason.parentElement?.firstElementChild as Element
    await expect(row).toContainElement(replace)
    await expect(gapBelow(row, reason)).toBe(formSpace.controlToHelper)
  },
}
