import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { richTextNodes } from './RichTextView'
import { decodeEntities, richTextToPlain } from './richText'

/** What the browser is sent for a formatted description. */
function html(value: string): string {
  return renderToStaticMarkup(createElement('div', null, richTextNodes(value)))
}

describe('a description shows the characters typed (FE-632)', () => {
  it('reads &amp;, &lt;, &gt;, quotes and &nbsp; back into characters', () => {
    expect(decodeEntities('Tom &amp; Jerry')).toBe('Tom & Jerry')
    expect(decodeEntities('1 &lt; 2 &gt; 0')).toBe('1 < 2 > 0')
    expect(decodeEntities('&quot;now&quot; &#39;then&#39;')).toBe(
      '"now" \'then\'',
    )
    expect(decodeEntities('no entities')).toBe('no entities')
  })

  it('a double space keeps both spaces', () => {
    expect(decodeEntities('two &nbsp;spaces')).toBe('two  spaces')
  })

  it('decodes once: typed "&lt;" stays "&lt;"', () => {
    expect(decodeEntities('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;')
    expect(richTextToPlain('<p>&amp;lt;b&amp;gt;</p>')).toBe('&lt;b&gt;')
  })

  it('formatted text: the page gets the characters, escaped by React', () => {
    expect(html('<p>Tom &amp; Jerry</p>')).toBe(
      '<div><p>Tom &amp; Jerry</p></div>',
    )
    // One escape, not two: the old view sent "&amp;amp;".
    expect(html('<p>Tom &amp; Jerry</p>')).not.toContain('&amp;amp;')
    expect(html('<p>1 &lt; 2</p>')).toBe('<div><p>1 &lt; 2</p></div>')
  })

  it('a description with a list keeps its list', () => {
    expect(
      html(
        '<p>Bring:</p><ul><li>Salt &amp; pepper</li><li>a &nbsp;b</li></ul>',
      ),
    ).toBe(
      '<div><p>Bring:</p><ul><li>Salt &amp; pepper</li><li>a  b</li></ul></div>',
    )
  })

  it('typed markup stays text and never becomes an element', () => {
    const out = html('<p>&lt;img src=x onerror=alert(1)&gt;</p>')
    expect(out).toBe('<div><p>&lt;img src=x onerror=alert(1)&gt;</p></div>')
    expect(out).not.toContain('<img')
  })

  it('the view decodes plain text too and never sets raw HTML', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'RichTextView.tsx'),
      'utf8',
    )
    expect(source).toContain('{decodeEntities(value)}')
    expect(source).not.toContain('dangerouslySetInnerHTML')
  })
})
