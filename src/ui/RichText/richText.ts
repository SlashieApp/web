/** Tags a task description may keep. Everything else is dropped. */
const ALLOWED = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  'ul',
  'ol',
  'li',
  'div',
])

/** True when the string carries markup, not only plain text. */
export function looksLikeRichText(value: string): boolean {
  return /<\/?[a-z]/i.test(value)
}

/**
 * Keep only the tags a description may use, with no attributes. Works without
 * the DOM, so a server render and the browser agree.
 *
 * Every `<` in the result opens or closes an allowed tag (FE-650). A tag's
 * name runs to the first space, slash or `>`, so `<img/src=x onerror=...>` is
 * an `img` and is dropped, however it is written. A `<` that starts no tag
 * ("2 < 3", a tag that never closes) is kept as the text `&lt;`. Running it
 * twice gives the same string.
 */
export function sanitizeRichText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\b[^>]*>|$)/gi, '')
    .replace(/<\/?([a-z][^\s/>]*)[^>]*>|</gi, (match, tag?: string) => {
      if (!tag) return '&lt;'
      const name = tag.toLowerCase()
      if (!ALLOWED.has(name)) return ''
      if (name === 'br') return '<br>'
      return match.startsWith('</') ? `</${name}>` : `<${name}>`
    })
}

/**
 * What the editor is filled with. A description from before the editor is
 * plain text whose lines end in a newline; the editor would show those as
 * spaces and save without them, so they become line breaks (FE-650).
 */
export function richTextForEditor(value: string): string {
  const clean = sanitizeRichText(value)
  if (looksLikeRichText(clean) || !/[\r\n]/.test(clean)) return clean
  return clean.trimEnd().replace(/\r\n?|\n/g, '<br>')
}

/**
 * `&amp;` and friends as the characters they stand for. The editor saves the
 * browser's `innerHTML`, which writes `&` as `&amp;`, `<` as `&lt;` and a
 * second space as `&nbsp;`. `&amp;` goes last, so `&amp;lt;` stays `&lt;`.
 * `&nbsp;` becomes a real non-breaking space, so a double space still shows.
 */
export function decodeEntities(text: string): string {
  if (!text.includes('&')) return text
  return text
    .replace(/&nbsp;/gi, '\u00a0')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
}

/**
 * The words of a description, for a preview or an empty check. The lines are
 * the app's (`richTextBlocks`): the editor writes a new line as `<div>`, so
 * an opening block breaks too, unless the words before it have already.
 */
export function richTextToPlain(value: string): string {
  return decodeEntities(
    sanitizeRichText(value)
      // A break at the foot of a line that has words is not another line.
      .replace(/(?<!<(?:p|div|li)>)<br>(?=<\/(?:p|div|li)>)/g, '')
      .replace(/<br>/g, '\n')
      .replace(/<\/(p|div|li)>/g, '\n')
      // Every other tag goes; the opening blocks stay for the next step.
      .replace(/<(?!(?:p|div|ul|ol)>)[^>]+>/g, '')
      .replace(/(?:<(?:p|div|ul|ol)>)+/g, (_, at: number, text: string) =>
        at === 0 || text[at - 1] === '\n' ? '' : '\n',
      )
      .replace(/&nbsp;/gi, ' '),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** What the API stores: nothing when the field has no words. */
export function richTextForSubmit(value: string): string {
  return richTextToPlain(value) ? sanitizeRichText(value) : ''
}
