/**
 * What a paste or a drop puts into the description box: only what saving
 * keeps (FE-749), so the box never shows more than will be stored. Needs the
 * browser: the HTML is read with `DOMParser`, whose document runs nothing and
 * loads nothing.
 */

import { sanitizeRichText } from './richText'

type Format = { b: boolean; i: boolean; u: boolean }

/** How the walk stands: the format around it, and whether newlines count. */
type Context = Format & { keepsLines: boolean }

/** Elements whose contents are not words for a reader. */
const SKIPPED = new Set([
  'script',
  'style',
  'title',
  'template',
  'noscript',
  'iframe',
  'object',
  'svg',
  'math',
  'select',
])

/** Elements that start a line and end it. A table's row is one line. */
const BLOCKS = new Set(
  'address article aside blockquote caption center dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav p pre section table tbody tfoot thead tr'.split(
    ' ',
  ),
)

const BOLD = /^(bold|bolder|[6-9]\d\d)$/
const NOT_BOLD = /^(normal|lighter|[1-5]\d\d)$/
const ITALIC = /^(italic|oblique)/

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * The format inside an element. A style wins over the tag: Google Docs wraps a
 * whole copy in a `<b>` that is not bold, and marks bold words with a style.
 * One that names no format ("inherit", as in the box's own list) says nothing.
 */
function formatInside(element: HTMLElement, around: Context): Context {
  const tag = element.localName
  const { fontWeight, fontStyle, textDecoration, whiteSpace } = element.style
  return {
    b:
      BOLD.test(fontWeight) ||
      (!NOT_BOLD.test(fontWeight) &&
        (around.b || tag === 'b' || tag === 'strong')),
    i:
      ITALIC.test(fontStyle) ||
      (fontStyle !== 'normal' && (around.i || tag === 'i' || tag === 'em')),
    u: around.u || tag === 'u' || textDecoration.includes('underline'),
    keepsLines:
      around.keepsLines || tag === 'pre' || whiteSpace.startsWith('pre'),
  }
}

/** The page's HTML as lines, lists and bold, italic or underlined words. */
function fromHtml(html: string): string {
  let out = ''
  /** What parts the words so far from the next: a line, a space, nothing. */
  let gap = '' as '<br>' | ' ' | ''
  /** In a table's cell, until its first words: no block starts a line there. */
  let cellOpens = false

  const atLineStart = () =>
    ['<br>', '<li>', '</ul>', '</ol>'].some((tag) => out.endsWith(tag))
  const put = (piece: string) => {
    // Before the first words only the copy's own space counts, not a line.
    if ((out || gap === ' ') && !atLineStart()) out += gap
    gap = ''
    cellOpens = false
    out += piece
  }
  /** A list's own tags start their line by themselves. */
  const putListTag = (tag: string) => {
    gap = ''
    cellOpens = false
    out += tag
  }

  const words = (text: string, format: Context) => {
    const collapsed = text.replace(/[ \t\r\n\f]+/g, ' ')
    // Spaces only: a non-breaking space is a word's own and stays.
    const core = collapsed.replace(/^ | $/g, '')
    if (collapsed.startsWith(' ')) gap ||= ' '
    if (!core) return
    let piece = escapeText(core)
    if (format.u) piece = `<u>${piece}</u>`
    if (format.i) piece = `<i>${piece}</i>`
    if (format.b) piece = `<b>${piece}</b>`
    put(piece)
    if (collapsed.endsWith(' ')) gap = ' '
  }

  const walk = (node: Node, context: Context) => {
    if (node instanceof Text) {
      const lines = context.keepsLines ? node.data.split('\n') : [node.data]
      lines.forEach((line, index) => {
        if (index > 0) put('<br>')
        words(line, context)
      })
      return
    }
    if (node instanceof Comment) {
      // Windows marks what was copied: the white space around it was not.
      if (node.data === 'StartFragment') gap = ''
      if (node.data === 'EndFragment') gap ||= '<br>'
      return
    }
    if (!(node instanceof Element)) return
    const element = node as HTMLElement
    const tag = element.localName
    const style = element.getAttribute('style') ?? ''
    if (SKIPPED.has(tag) || element.style.display === 'none') return
    // The bullet or number Word writes out in front of a list's item.
    if (/mso-list:\s*ignore/i.test(style)) return
    if (tag === 'br') {
      put('<br>')
      return
    }
    const inside = formatInside(element, context)
    const children = () => {
      for (const child of element.childNodes) walk(child, inside)
    }
    const listPart =
      tag === 'ul' ||
      tag === 'ol' ||
      (tag === 'li' && element.parentElement?.closest('ul, ol') != null)
    if (listPart) {
      putListTag(`<${tag}>`)
      children()
      putListTag(`</${tag}>`)
      return
    }
    // Word's list is paragraphs in a row, each with its own mark.
    if (/mso-list:\s*l\d/i.test(style)) {
      const mark = element.querySelector('[style*="Ignore"]')?.textContent ?? ''
      const list = /^\s*\w+[.)]/.test(mark) ? 'ol' : 'ul'
      putListTag(`<${list}><li>`)
      children()
      putListTag(`</li></${list}>`)
      return
    }
    if (tag === 'td' || tag === 'th') {
      cellOpens = true
      children()
      // An empty cell leaves the row as it was.
      if (!cellOpens) gap = ' '
      cellOpens = false
      return
    }
    const block = BLOCKS.has(tag)
    if (block && !cellOpens) gap = '<br>'
    children()
    if (block && !cellOpens) gap = '<br>'
  }

  // Without a `<body>` of its own the parser drops a space the copy starts with.
  const page = /<(html|body)\b/i.test(html) ? html : `<body>${html}`
  walk(new DOMParser().parseFromString(page, 'text/html').body, {
    b: false,
    i: false,
    u: false,
    keepsLines: false,
  })
  // The space the copy ends with.
  if (out && gap === ' ') put('')
  return out.replace(/<\/(ul|ol)><\1>/g, '').replace(/(?:<br>)+$/, '')
}

/** Plain text as it was written: markup stays words, and spaces in a row show. */
function fromText(text: string): string {
  return escapeText(text)
    .replace(/\r\n?/g, '\n')
    .replace(/\n+$/, '')
    .replace(/ (?= )/g, '\u00a0')
    .replace(/\n/g, '<br>')
}

/**
 * Whether the caret stands right after a line break in the item (Shift+Enter),
 * also when it is already inside the bold word that starts the line.
 */
function startsALine(item: Element, caret: Range): boolean {
  const before = document.createRange()
  before.setStart(item, 0)
  before.setEnd(caret.startContainer, caret.startOffset)
  const box = document.createElement('div')
  box.append(before.cloneContents())
  return /<br>(<\/?(b|i|u|strong|em)>)*$/.test(box.innerHTML)
}

/** With the caret in a list each line is an item, as it is when typed. */
function forTheCaret(html: string): string {
  if (!html.includes('<br>') || /<[uo]l>/.test(html)) return html
  const selection = window.getSelection()
  if (!selection?.rangeCount) return html
  const caret = selection.getRangeAt(0)
  const at = caret.startContainer
  const element = at instanceof Element ? at : at.parentElement
  const item = element?.closest('[contenteditable] li')
  // On a line of its own in an item they are more of its lines: as items the
  // browser would put them above it.
  if (!item || startsALine(item, caret)) return html
  return html
    .split('<br>')
    .filter((line) => line.trim())
    .map((line) => `<li>${line}</li>`)
    .join('')
}

/**
 * Puts the clipboard's or a drag's content where the caret is, as one Undo
 * step, which writing `innerHTML` would not be.
 */
export function insertFromClipboard(data: DataTransfer) {
  const html =
    sanitizeRichText(fromHtml(data.getData('text/html'))) ||
    fromText(data.getData('text/plain'))
  if (html) document.execCommand('insertHTML', false, forTheCaret(html))
}
