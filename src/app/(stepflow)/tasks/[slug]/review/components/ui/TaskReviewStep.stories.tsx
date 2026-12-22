import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  expectGaps,
  expectLineUnder,
} from '@/app/(stepflow)/stepFlowSpacing.testing'
import { REVIEW_COMMENT_MAX } from '@/content/reviews/reviewModel'
import { formSpace } from '@/theme/styles'
import { gapBelow } from '@/ui/FormField/formGap.testing'
import { controlOf, expectField } from '@/ui/Modal/taskDialogSpacing.testing'

import {
  REVIEW_STORY_COMMENT,
  REVIEW_ZH_HK,
  withReviewZhHk,
} from '../taskReviewStoryFixtures'
import { TaskReviewStep, type TaskReviewStepProps } from './TaskReviewStep'

/** Keeps the stars and comment in state so the form is live in Storybook. */
function ReviewStepDemo(props: TaskReviewStepProps) {
  const [stars, setStars] = useState(props.stars)
  const [comment, setComment] = useState(props.comment)
  return (
    <TaskReviewStep
      {...props}
      stars={stars}
      comment={comment}
      onStarsChange={setStars}
      onCommentChange={setComment}
    />
  )
}

const meta = {
  title: 'Review flow/TaskReviewStep',
  component: ReviewStepDemo,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 400 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    stars: 0,
    comment: '',
    onStarsChange: () => {},
    onCommentChange: () => {},
  },
} satisfies Meta<typeof ReviewStepDemo>

export default meta
type Story = StoryObj<typeof meta>

/** No star yet: the stars, and what comes after them. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('radiogroup', { name: 'Your rating' }),
    ).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

/** Each star has its own word, so nobody has to guess what a three means. */
export const Words: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const words = ['Poor', 'Not great', 'Okay', 'Good', 'Excellent']
    for (const [index, word] of words.entries()) {
      await userEvent.click(
        canvas.getByRole('radio', { name: `${index + 1} out of 5 stars` }),
      )
      await expect(
        await canvas.findByText(`${word}. Add a comment, or post it now.`),
      ).toBeVisible()
    }
  },
}

/** Three stars. */
export const Rated: Story = { args: { stars: 3 } }

/** Stars and a comment. */
export const Filled: Story = {
  args: { stars: 5, comment: REVIEW_STORY_COMMENT },
}

/** The button was pressed with no star picked. */
export const StarsRequired: Story = { args: { showErrors: true } }

/** Changing a review that was sent: the word alone, with no "post it now". */
export const Editing: Story = {
  args: { stars: 4, comment: REVIEW_STORY_COMMENT, editing: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Good.')).toBeVisible()
  },
}

/** A comment at the 500 character limit: the counter is full. */
export const CommentAtLimit: Story = {
  args: {
    stars: 5,
    comment: 'Tidy work. '.repeat(46).slice(0, REVIEW_COMMENT_MAX),
  },
}

/** A comment over the limit (sent from somewhere else) says so. */
export const CommentTooLong: Story = {
  args: { stars: 5, comment: 'Tidy work. '.repeat(50) },
  play: async ({ canvasElement }) => {
    const error = await within(canvasElement).findByText(
      'Comment must be 500 characters or fewer.',
    )
    await waitFor(() => expect(error).toBeVisible())
  },
}

/** zh-HK. */
export const ZhHk: Story = {
  parameters: REVIEW_ZH_HK,
  decorators: [withReviewZhHk],
  args: { stars: 5 },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        '非常好。你可以加上留言，或現在發佈。',
      ),
    ).toBeVisible()
  },
}

/**
 * Form spacing (FE-481): the line under the stars is 4 below them; the stars,
 * the comment and the notes are field groups, 20 apart; the comment's label is
 * 8 above it.
 */
export const Spacing: Story = {
  args: { stars: 5, comment: REVIEW_STORY_COMMENT },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const comment = canvas.getByRole('textbox')
    await waitFor(() => expect(comment).toBeVisible())
    const stars = canvas.getByRole('radiogroup')
    const starsField = stars.closest('[role="group"]') as HTMLElement
    await expectLineUnder(stars, starsField, /^Excellent\./)
    const field = comment.closest('[role="group"]') as HTMLElement
    await expectField(field, null)
    await expect(controlOf(field)).toContainElement(comment)
    await waitFor(async () =>
      expect(gapBelow(starsField, field)).toBe(formSpace.fieldGap),
    )
    await expectGaps(
      [...(field.parentElement as HTMLElement).children],
      formSpace.fieldGap,
    )
  },
}
