import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'

import { RichTextInput } from './RichTextInput'

function Demo({
  value = '',
  onValue,
}: {
  value?: string
  /** Each value the field sends up. */
  onValue?: (value: string) => void
}) {
  const [text, setText] = useState(value)
  return (
    <RichTextInput
      value={text}
      onChange={(next) => {
        setText(next)
        onValue?.(next)
      }}
      placeholder="What's the job, and anything a worker should know?"
    />
  )
}

const meta = {
  title: 'UI/RichTextInput',
  component: Demo,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

/** Empty: bold, italic and a list, with the placeholder in the field. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: 'Bold' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Italic' })).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Bullet list' }),
    ).toBeVisible()
    await expect(canvas.getByRole('textbox')).toBeVisible()
  },
}

/** A saved description, with bold and a list. */
export const Filled: Story = {
  args: { value: '<p>Fix the <b>tap</b></p><ul><li>Bring a washer</li></ul>' },
}

/**
 * A description from before the editor: plain text with line breaks (FE-650).
 * The lines show, opening and leaving the field is not an edit, and an edit
 * keeps them.
 */
export const OldPlainText: Story = {
  args: { value: 'Line one\nLine two\n\nLine four', onValue: fn() },
  play: async ({ canvasElement, args }) => {
    const editor = within(canvasElement).getByRole('textbox')
    await expect(editor.querySelectorAll('br')).toHaveLength(3)
    await expect(editor.innerText).toBe('Line one\nLine two\n\nLine four')

    await userEvent.click(editor)
    await userEvent.tab()
    await expect(args.onValue).not.toHaveBeenCalled()

    await userEvent.type(editor, '!')
    await expect(args.onValue).toHaveBeenCalled()
    const sent = (args.onValue as ReturnType<typeof fn>).mock.lastCall?.[0]
    await expect(sent).toContain('Line one<br>Line two<br><br>Line four')
    await expect(sent).toContain('!')
    await expect(sent).not.toContain('\n')
  },
}

/**
 * A stored description that carries tags it may not have (FE-650). The
 * editor is filled through `innerHTML`, so nothing but the allowed tags may
 * reach it: no image, no handler, and the words stay.
 */
export const DropsOtherTags: Story = {
  args: {
    value:
      '<p>Fix the tap</p><img/src=x onerror="window.__richTextRan=1"><svg/onload="window.__richTextRan=1"><b/onclick="window.__richTextRan=1">soon</b>',
  },
  play: async ({ canvasElement }) => {
    const editor = within(canvasElement).getByRole('textbox')
    await expect(editor.innerHTML).toBe('<p>Fix the tap</p><b>soon</b>')
    await expect(editor.querySelector('img, svg, [onclick]')).toBeNull()
    // A broken image would have fired its handler by now.
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(
      (window as unknown as { __richTextRan?: number }).__richTextRan,
    ).toBeUndefined()
  },
}
