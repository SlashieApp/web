'use client'

import { Box, HStack } from '@chakra-ui/react'
import {
  type ClipboardEvent,
  type DragEvent,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { LuBold, LuItalic, LuList } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { sdlFocusRing } from '@/theme/styles'

import {
  useFormField,
  useFormFieldControlProps,
} from '../FormField/formFieldContext'
import { IconButton } from '../IconButton'
import { richTextCss } from './RichTextView'
import { richTextFromClipboard } from './clipboard'
import bag from './i11n.json'
import { richTextForEditor, sanitizeRichText } from './richText'

export type RichTextInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** The box's name, when no `FormField` around it gives one. */
  label?: string
  id?: string
  disabled?: boolean
  /** Added to the form field's helper and error. */
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  inputRef?: Ref<HTMLDivElement>
}

const FORMATS = [
  { command: 'bold', label: 'bold', Icon: LuBold },
  { command: 'italic', label: 'italic', Icon: LuItalic },
  { command: 'insertUnorderedList', label: 'list', Icon: LuList },
] as const

/** A button whose format is on where the caret is: the chosen chips' green. */
const pressedStyles = {
  bg: 'status.success.soft',
  color: 'status.success.fg',
  _hover: { bg: 'status.success.soft' },
} as const

/** No words and no list item: an emptied box can keep a `<br>`. */
function isBlank(editor: HTMLElement): boolean {
  return !editor.textContent && !editor.querySelector('li')
}

/** Puts the caret where a drag was let go. */
function moveCaretTo(x: number, y: number) {
  const position = document.caretPositionFromPoint?.(x, y)
  let range: Range | null = null
  if (position) {
    range = document.createRange()
    range.setStart(position.offsetNode, position.offset)
  } else range = document.caretRangeFromPoint?.(x, y) ?? null
  if (!range) return
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

/**
 * A description with bold, italic and a list. The value is HTML limited to
 * those tags. An empty field stays empty rather than storing a blank paragraph.
 * A paste or a drop goes in already cut down to them (`clipboard.ts`).
 */
export function RichTextInput({
  value,
  onChange,
  placeholder,
  label,
  id,
  disabled,
  inputRef,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
}: RichTextInputProps) {
  const t = useI11n(bag)
  const field = useFormField()
  const control = useFormFieldControlProps({
    id,
    disabled,
    'aria-describedby': describedBy,
  })
  const invalid = ariaInvalid ?? control['aria-invalid']
  const editorRef = useRef<HTMLDivElement | null>(null)
  /** The value the editor was last filled from, and the markup it was given. */
  const filled = useRef<{ from: string; html: string } | null>(null)
  /** The box's own text is being dragged: the browser moves it itself. */
  const draggingOwn = useRef(false)
  const [blank, setBlank] = useState(true)
  /** The commands on where the caret is, e.g. "bold italic". */
  const [active, setActive] = useState('')

  useEffect(() => {
    const editor = editorRef.current
    if (!editor || document.activeElement === editor) return
    const next = richTextForEditor(value)
    if (editor.innerHTML !== next) editor.innerHTML = next
    filled.current = { from: value, html: next }
    setBlank(isBlank(editor))
  }, [value])

  const readFormats = useCallback(() => {
    if (document.activeElement !== editorRef.current) return
    setActive(
      FORMATS.map((format) => format.command)
        .filter((command) => document.queryCommandState(command))
        .join(' '),
    )
  }, [])

  useEffect(() => {
    document.addEventListener('selectionchange', readFormats)
    return () => document.removeEventListener('selectionchange', readFormats)
  }, [readFormats])

  const publish = () => {
    const html = sanitizeRichText(editorRef.current?.innerHTML ?? '')
    // Untouched since it was filled: opening an old plain description and
    // leaving it is not an edit, though its markup now has line breaks.
    const was = filled.current
    if (was && was.from === value && was.html === html) return
    onChange(html)
  }

  const format = (command: (typeof FORMATS)[number]['command']) => {
    editorRef.current?.focus()
    document.execCommand(command)
    publish()
    readFormats()
  }

  /** As one Undo step, which writing `innerHTML` would not be. */
  const insert = (data: DataTransfer) => {
    const html = richTextFromClipboard(data)
    if (html) document.execCommand('insertHTML', false, html)
  }

  const paste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    insert(event.clipboardData)
  }

  const drop = (event: DragEvent<HTMLDivElement>) => {
    if (draggingOwn.current || control.disabled) return
    event.preventDefault()
    editorRef.current?.focus()
    moveCaretTo(event.clientX, event.clientY)
    insert(event.dataTransfer)
  }

  return (
    <Box
      borderWidth="1px"
      borderColor={invalid ? 'status.danger.fg' : 'border.default'}
      borderRadius="lg"
      bg="bg.surface"
      overflow="hidden"
      _focusWithin={sdlFocusRing}
      // The buttons stay as they were while the focus is on one of them.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive('')
      }}
    >
      <HStack
        gap={0.5}
        px={1.5}
        py={1}
        borderBottomWidth="1px"
        borderColor="border.default"
      >
        {FORMATS.map(({ command, label, Icon }) => (
          <IconButton
            key={command}
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t[label]}
            aria-pressed={active.includes(command)}
            disabled={control.disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => format(command)}
            {...(active.includes(command) ? pressedStyles : null)}
          >
            <Icon aria-hidden />
          </IconButton>
        ))}
      </HStack>
      <Box position="relative">
        <Box
          ref={(node: HTMLDivElement | null) => {
            editorRef.current = node
            if (typeof inputRef === 'function') inputRef(node)
            else if (inputRef) inputRef.current = node
          }}
          id={control.id}
          role="textbox"
          aria-multiline="true"
          aria-label={label ?? (field ? undefined : placeholder)}
          aria-labelledby={label ? undefined : field?.labelId}
          aria-describedby={control['aria-describedby']}
          aria-invalid={invalid}
          aria-required={control.required || undefined}
          aria-disabled={control.disabled || undefined}
          aria-placeholder={placeholder}
          contentEditable={!control.disabled}
          suppressContentEditableWarning
          minH="7.5rem"
          px={3}
          py={2}
          fontSize="md"
          lineHeight="tall"
          color="text.default"
          outline="none"
          css={richTextCss}
          onInput={() => {
            const editor = editorRef.current
            if (editor) setBlank(isBlank(editor))
            publish()
            readFormats()
          }}
          // Ctrl+B with only a caret changes no text and no selection.
          onKeyUp={readFormats}
          onBlur={publish}
          onPaste={paste}
          onDragStart={() => {
            draggingOwn.current = true
          }}
          onDragEnd={() => {
            draggingOwn.current = false
          }}
          // A dropped file would otherwise be opened in place of the page.
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes('Files'))
              event.preventDefault()
          }}
          onDrop={drop}
        />
        {/* Over the box, not in it: the caret stays at the start, and the
            hint is never read as what was typed. */}
        {blank && placeholder ? (
          <Box
            aria-hidden
            position="absolute"
            top={0}
            insetX={0}
            px={3}
            py={2}
            fontSize="md"
            lineHeight="tall"
            color="text.subtle"
            pointerEvents="none"
          >
            {placeholder}
          </Box>
        ) : null}
      </Box>
    </Box>
  )
}
