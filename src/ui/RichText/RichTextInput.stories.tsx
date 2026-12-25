import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { FormField } from '../FormField/FormField'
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
      placeholder="What’s the job, and anything a worker should know?"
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

/** A saved description, with bold and a list, whose bullets show (FE-749). */
export const Filled: Story = {
  args: { value: '<p>Fix the <b>tap</b></p><ul><li>Bring a washer</li></ul>' },
  play: async ({ canvasElement }) => {
    const item = within(canvasElement).getByText('Bring a washer')
    await expect(getComputedStyle(item).listStyleType).toBe('disc')
  },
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

/** What a clipboard or a drag holds. */
function carrying(html: string, text = ''): DataTransfer {
  const data = new DataTransfer()
  if (html) data.setData('text/html', html)
  data.setData('text/plain', text)
  return data
}

function pasteInto(editor: HTMLElement, html: string, text = '') {
  editor.dispatchEvent(
    new ClipboardEvent('paste', {
      clipboardData: carrying(html, text),
      bubbles: true,
      cancelable: true,
    }),
  )
}

/** The box as a real edit leaves it: nothing selected, caret at the end. */
function emptyOut(editor: HTMLElement) {
  editor.focus()
  document.execCommand('selectAll')
  document.execCommand('delete')
}

const lastValue = (onValue: unknown) =>
  (onValue as ReturnType<typeof fn>).mock.lastCall?.[0] as string

/**
 * In a form field the box takes the field's name, help and error, and is
 * marked required and invalid like any other control (FE-744).
 */
export const NamedByItsField: Story = {
  render: () => (
    <FormField
      label="Description"
      helperText="Say what needs doing."
      errorText="Add a description."
      required
    >
      <RichTextInput value="" onChange={() => {}} placeholder="The job" />
    </FormField>
  ),
  play: async ({ canvasElement }) => {
    const editor = within(canvasElement).getByRole('textbox', {
      name: /^Description/,
    })
    await expect(editor).not.toHaveAttribute('aria-label')
    await expect(editor).toHaveAccessibleDescription(
      /Say what needs doing\..*Add a description\./,
    )
    await expect(editor).toHaveAttribute('aria-invalid', 'true')
    await expect(editor).toHaveAttribute('aria-required', 'true')
    await expect(editor).toHaveAttribute('aria-placeholder', 'The job')
  },
}

/** Bold, Italic and List say when they are on where the caret is (FE-749). */
export const MarksWhatIsOn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const editor = canvas.getByRole('textbox')
    const button = (name: string) => canvas.getByRole('button', { name })
    const pressed = (name: string, on: boolean) =>
      waitFor(() =>
        expect(button(name)).toHaveAttribute('aria-pressed', String(on)),
      )
    await pressed('Bold', false)
    const off = getComputedStyle(button('Bold')).backgroundColor

    await userEvent.click(button('Bold'))
    await pressed('Bold', true)
    await pressed('Italic', false)
    // The fill comes in over the press transition.
    await waitFor(() =>
      expect(getComputedStyle(button('Bold')).backgroundColor).not.toBe(off),
    )
    document.execCommand('insertText', false, 'soon')
    await userEvent.click(button('Bullet list'))
    await pressed('Bullet list', true)

    // Still so with the focus on a button, and gone once it leaves the field.
    button('Italic').focus()
    await pressed('Bold', true)
    button('Italic').blur()
    await pressed('Bold', false)
    await pressed('Bullet list', false)
    await expect(editor).toHaveTextContent('soon')
  },
}

/** The hint is back once everything is deleted, and is never in the box. */
export const HintComesBack: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const editor = canvas.getByRole('textbox')
    const hint = () => canvas.queryByText(/^What’s the job/)
    await expect(hint()).toBeVisible()
    await expect(editor).toHaveTextContent('')

    editor.focus()
    document.execCommand('insertText', false, 'abc')
    await waitFor(() => expect(hint()).toBeNull())
    emptyOut(editor)
    await waitFor(() => expect(hint()).toBeVisible())
    await expect(editor.contains(hint())).toBe(false)
    // The caret is at the start of the first line, where the hint is drawn.
    await expect(hint()?.getBoundingClientRect().top).toBe(
      editor.getBoundingClientRect().top,
    )

    await userEvent.click(canvas.getByRole('button', { name: 'Bullet list' }))
    await waitFor(() => expect(hint()).toBeNull())
  },
}

/**
 * A paste shows what will be saved (FE-749): blocks become lines, lists and
 * bold stay, and nothing else reaches the box. One Undo takes it back.
 */
export const PasteShowsWhatIsSaved: Story = {
  args: { onValue: fn() },
  play: async ({ canvasElement, args }) => {
    const editor = within(canvasElement).getByRole('textbox')
    const ran = window as unknown as { __pasteRan?: number }
    const page = [
      '<meta charset="utf-8"><style>p{color:red}</style>',
      '<h1 style="font-size:40px;color:red">Big heading</h1>',
      '<h2>Two</h2>',
      '<p style="background:#000;color:#fff" onclick="window.__pasteRan=1">',
      '  Some <a href="javascript:window.__pasteRan=1">link words</a>',
      '  and <strong>bold</strong> <em>slanted</em>   words 🔧</p>',
      '<img src="x" onerror="window.__pasteRan=1">',
      '<script>window.__pasteRan=1</script>',
      '<table><tbody><tr><td>cell1</td><td>cell2</td></tr></tbody></table>',
      '<ul>\n  <li><p>One</p></li>\n  <li>Two &amp; &lt;b&gt;</li>\n</ul>',
      '<div>a</div><div><br></div><div>b</div><br class="x">',
    ].join('')

    emptyOut(editor)
    pasteInto(editor, page)
    const expected =
      'Big heading<br>Two<br>Some link words and <b>bold</b> <i>slanted</i> words 🔧<br>cell1<br>cell2<ul><li>One</li><li>Two &amp; &lt;b&gt;</li></ul>a<br><br>b'
    await waitFor(() => expect(editor.innerHTML).toBe(expected))
    await expect(lastValue(args.onValue)).toBe(expected)
    await expect(
      editor.querySelector('[style], [class], a, img, table, script'),
    ).toBeNull()

    document.execCommand('undo')
    await expect(editor).toHaveTextContent('')
    await expect(ran.__pasteRan).toBeUndefined()
  },
}

/**
 * Word writes bold in styles and tags, with its own head and comments. Google
 * Docs wraps everything in a `<b>` that is not bold.
 */
export const PasteFromWordAndDocs: Story = {
  args: { onValue: fn() },
  play: async ({ canvasElement, args }) => {
    const editor = within(canvasElement).getByRole('textbox')
    const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office">
<head><title>Quote</title><style><!-- p.MsoNormal {margin:0} --></style></head>
<body lang=EN-GB><!--StartFragment-->
<p class=MsoNormal><span style='font-weight:600'>Fix</span> <span
style='font-style:italic'>the</span> <u>tap</u><o:p></o:p></p>
<p class=MsoNormal><o:p>&nbsp;</o:p></p>
<p class=MsoNormal><!--[if !supportLists]--><span>·<span>&nbsp; </span></span><!--[endif]-->Washer<o:p></o:p></p>
<!--EndFragment--></body></html>`
    emptyOut(editor)
    pasteInto(editor, word)
    await waitFor(() =>
      expect(editor.innerText.replace(/\u00a0/g, ' ')).toBe(
        'Fix the tap\n \n·  Washer',
      ),
    )
    await expect(editor.innerHTML).toContain('<b>Fix</b> <i>the</i> <u>tap</u>')
    await expect(lastValue(args.onValue)).toBe(editor.innerHTML)

    const docs =
      '<b style="font-weight:normal" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:400">Plain and </span><span style="font-weight:600">heavy</span></p></b>'
    emptyOut(editor)
    pasteInto(editor, docs)
    await waitFor(() => expect(editor.innerHTML).toBe('Plain and <b>heavy</b>'))
  },
}

/** Plain text keeps its lines, and markup typed as words stays words. */
export const PasteLongPlainText: Story = {
  args: { onValue: fn() },
  play: async ({ canvasElement, args }) => {
    const editor = within(canvasElement).getByRole('textbox')
    const long = 'a'.repeat(5000)
    emptyOut(editor)
    pasteInto(editor, '', `<img src=x onerror=alert(1)>\r\n2 < 3\n${long}\n`)
    await waitFor(() => expect(editor.querySelectorAll('br')).toHaveLength(2))
    await expect(editor.querySelector('img')).toBeNull()
    await expect(editor.innerText).toBe(
      `<img src=x onerror=alert(1)>\n2 < 3\n${long}`,
    )
    await expect(lastValue(args.onValue)).toBe(editor.innerHTML)
  },
}

/** A drop goes through the same cut as a paste, and a file is left alone. */
export const DropShowsWhatIsSaved: Story = {
  args: { value: 'Start', onValue: fn() },
  play: async ({ canvasElement, args }) => {
    const editor = within(canvasElement).getByRole('textbox')
    const box = editor.getBoundingClientRect()
    const drop = (dataTransfer: DataTransfer) => {
      const event = new DragEvent('drop', {
        dataTransfer,
        bubbles: true,
        cancelable: true,
        clientX: box.right - 20,
        clientY: box.top + 16,
      })
      editor.dispatchEvent(event)
      return event
    }
    drop(carrying('<h1 style="color:red"> <em>dropped</em></h1>'))
    await waitFor(() => expect(editor).toHaveTextContent(/^Start\s?dropped$/))
    await expect(editor.querySelector('h1, [style]')).toBeNull()
    await expect(lastValue(args.onValue)).toBe(editor.innerHTML)

    const files = new DataTransfer()
    files.items.add(new File(['x'], 'photo.png', { type: 'image/png' }))
    const before = editor.innerHTML
    await expect(drop(files).defaultPrevented).toBe(true)
    await expect(editor.innerHTML).toBe(before)
  },
}
