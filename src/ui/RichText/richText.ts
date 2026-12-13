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
 */
export function sanitizeRichText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, tag: string) => {
      const name = tag.toLowerCase()
      if (!ALLOWED.has(name)) return ''
      if (name === 'br') return '<br>'
      return match.startsWith('</') ? `</${name}>` : `<${name}>`
    })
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

/** The words of a description, for a preview or an empty check. */
export function richTextToPlain(value: string): string {
  return decodeEntities(
    sanitizeRichText(value)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' '),
  )
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** What the API stores: nothing when the field has no words. */
export function richTextForSubmit(value: string): string {
  return richTextToPlain(value) ? sanitizeRichText(value) : ''
}
