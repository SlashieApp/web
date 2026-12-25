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
  'template',
  'noscript',
  'iframe',
  'object',
  'svg',
  'math',
  'select',
])

/** Elements that start a line and end it: a table's cells count. */
const BLOCKS = new Set(
  'address article aside blockquote caption center dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav p pre section table tbody td tfoot th thead tr'.split(
    ' ',
  ),
)

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * The format inside an element. A style wins over the tag: Google Docs wraps a
 * whole copy in a `<b>` that is not bold, and marks bold words with a style.
 */
function formatInside(element: HTMLElement, around: Context): Context {
  const tag = element.localName
  const { fontWeight, fontStyle, textDecoration, whiteSpace } = element.style
  return {
    b: fontWeight
      ? /^(bold|bolder|[6-9]00)$/.test(fontWeight)
      : around.b || tag === 'b' || tag === 'strong',
    i: fontStyle
      ? fontStyle !== 'normal'
      : around.i || tag === 'i' || tag === 'em',
    u: around.u || tag === 'u' || textDecoration.includes('underline'),
    keepsLines:
      around.keepsLines || tag === 'pre' || whiteSpace.startsWith('pre'),
  }
}

/** The page's HTML as lines, lists and bold, italic or underlined words. */
function fromHtml(html: string): string {
  let out = ''
  /** A block started or ended: the next words go on a new line. */
  let lineEnded = false
  /** White space in the source, kept only if a word follows on the line. */
  let space = false

  const atLineStart = () =>
    !out || ['<br>', '<li>', '</ul>', '</ol>'].some((tag) => out.endsWith(tag))
  const put = (piece: string) => {
    if (!atLineStart()) {
      if (lineEnded) out += '<br>'
      else if (space) out += ' '
    }
    lineEnded = false
    space = false
    out += piece
  }
  /** A list's own tags start their line by themselves. */
  const putListTag = (tag: string) => {
    lineEnded = false
    space = false
    out += tag
  }

  const words = (text: string, format: Context) => {
    const collapsed = text.replace(/[ \t\r\n\f]+/g, ' ')
    // Spaces only: a non-breaking space is a word's own and stays.
    const core = collapsed.replace(/^ | $/g, '')
    if (collapsed.startsWith(' ')) space = true
    if (!core) return
    let piece = escapeText(core)
    if (format.u) piece = `<u>${piece}</u>`
    if (format.i) piece = `<i>${piece}</i>`
    if (format.b) piece = `<b>${piece}</b>`
    put(piece)
    if (collapsed.endsWith(' ')) space = true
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
    if (!(node instanceof Element)) return
    const element = node as HTMLElement
    const tag = element.localName
    if (SKIPPED.has(tag) || element.style.display === 'none') return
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
    const block = BLOCKS.has(tag)
    if (block) {
      lineEnded = true
      space = false
    }
    children()
    if (block) {
      lineEnded = true
      space = false
    }
  }

  walk(new DOMParser().parseFromString(html, 'text/html').body, {
    b: false,
    i: false,
    u: false,
    keepsLines: false,
  })
  return out.replace(/(?:<br>)+$/, '')
}

function fromText(text: string): string {
  return escapeText(text.replace(/[\r\n]+$/, '')).replace(/\r\n?|\n/g, '<br>')
}

/** The clipboard's or a drag's content, ready for the box. Empty: nothing. */
export function richTextFromClipboard(data: DataTransfer): string {
  const html = data.getData('text/html')
  return sanitizeRichText(
    (html && fromHtml(html)) || fromText(data.getData('text/plain')),
  )
}
