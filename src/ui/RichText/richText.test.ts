import { describe, expect, it } from 'vitest'

import {
  richTextForEditor,
  richTextForSubmit,
  richTextToPlain,
  sanitizeRichText,
} from './richText'

describe('sanitizeRichText', () => {
  it('keeps bold, italic and lists, and drops scripts and attributes', () => {
    expect(
      sanitizeRichText(
        '<p onclick="x">Hello <strong>there</strong></p><script>alert(1)</script><ul><li>One</li></ul>',
      ),
    ).toBe('<p>Hello <strong>there</strong></p><ul><li>One</li></ul>')
  })
})

describe('richTextToPlain', () => {
  it('reads the words out of markup', () => {
    expect(
      richTextToPlain('<p>Fix the <b>tap</b></p><ul><li>Washer</li></ul>'),
    ).toBe('Fix the tap\nWasher')
    expect(richTextToPlain('<p><br></p>')).toBe('')
  })

  it('keeps the lines the editor wrote as blocks (FE-749)', () => {
    expect(richTextToPlain('Fix the tap<div>Bring a washer</div>')).toBe(
      'Fix the tap\nBring a washer',
    )
    expect(richTextToPlain('line one<div>line two</div>')).toBe(
      'line one\nline two',
    )
    expect(richTextToPlain('Intro<ul><li>a</li><li>b</li></ul>')).toBe(
      'Intro\na\nb',
    )
  })

  it('adds no line where the words have broken already', () => {
    expect(richTextToPlain('<ul><li>a</li></ul><p>b</p>')).toBe('a\nb')
    expect(richTextToPlain('a<br><div>b</div>')).toBe('a\nb')
    expect(richTextToPlain('<p><b>a</b></p><p>b</p>')).toBe('a\nb')
    // An empty line stays one empty line.
    expect(richTextToPlain('a<div><br></div><div>b</div>')).toBe('a\n\nb')
    // A break at the foot of a line is not another line.
    expect(richTextToPlain('<div>a<br></div><div>b</div>')).toBe('a\nb')
  })
})

describe('richTextForSubmit', () => {
  it('stores nothing when the field is empty', () => {
    expect(richTextForSubmit('<p><br></p>')).toBe('')
    expect(richTextForSubmit('<p>Hello</p>')).toBe('<p>Hello</p>')
  })
})

describe('sanitizeRichText drops every tag off its list, however written (FE-650)', () => {
  const hostile = [
    '<img/src=x onerror=alert(1)>',
    '<svg/onload=alert(1)>',
    '<IMG SRC=x ONERROR=alert(1)>',
    '<iframe\tsrc="javascript:alert(1)"></iframe>',
    '<a href="javascript:alert(1)">link</a>',
    '<x-app onclick=alert(1)>',
    '<b-x onclick=alert(1)>',
    '<math><mtext></mtext></math>',
    '<img src=x onerror=alert(1)',
    '<script/x>alert(1)</script >',
    '<style>p{}</style',
    '<!-- <img src=x onerror=alert(1)>',
    '<b/onclick=alert(1)>bold</b>',
    '<p\nonmouseover=alert(1)>hi</p>',
  ]

  /** Every `<` left must open or close an allowed tag, with nothing inside it. */
  const onlyAllowedTags = (out: string) =>
    out.replace(/<\/?(?:p|br|b|strong|i|em|u|ul|ol|li|div)>/g, '')

  it.each(hostile)('%s', (input) => {
    const out = sanitizeRichText(input)
    expect(onlyAllowedTags(out)).not.toContain('<')
    expect(out).not.toMatch(/<[^>]*\son/i)
    expect(out).not.toMatch(/<(?:img|svg|script|style|iframe|a|math)/i)
  })

  it('keeps an allowed tag and drops what was written inside it', () => {
    expect(sanitizeRichText('<b/onclick=alert(1)>bold</b>')).toBe('<b>bold</b>')
    expect(sanitizeRichText('<P CLASS="x">hi</P>')).toBe('<p>hi</p>')
    expect(sanitizeRichText('one<br/>two<BR >three')).toBe(
      'one<br>two<br>three',
    )
  })

  it('a "<" that starts no tag stays as text', () => {
    expect(sanitizeRichText('2 < 3 and 5 > 4')).toBe('2 &lt; 3 and 5 > 4')
    expect(richTextToPlain('2 < 3 and 5 > 4')).toBe('2 < 3 and 5 > 4')
    expect(sanitizeRichText('<img src=x onerror=alert(1)')).toBe(
      '&lt;img src=x onerror=alert(1)',
    )
  })

  it('running it twice changes nothing more', () => {
    for (const input of [...hostile, '2 < 3', '<p>Tom &amp; Jerry</p>']) {
      const once = sanitizeRichText(input)
      expect(sanitizeRichText(once)).toBe(once)
    }
  })
})

describe('richTextForEditor keeps the lines of an old plain description (FE-650)', () => {
  it('turns newlines into line breaks', () => {
    expect(richTextForEditor('Line one\nLine two\n\nLine four')).toBe(
      'Line one<br>Line two<br><br>Line four',
    )
    expect(richTextForEditor('Windows\r\nlines\n')).toBe('Windows<br>lines')
  })

  it('leaves markup and one-line text alone', () => {
    expect(richTextForEditor('<p>One</p>\n<p>Two</p>')).toBe(
      '<p>One</p>\n<p>Two</p>',
    )
    expect(richTextForEditor('Tom &amp; Jerry')).toBe('Tom &amp; Jerry')
    expect(richTextForEditor('')).toBe('')
  })

  it('what it gives the editor reads back as the same lines', () => {
    expect(richTextToPlain(richTextForEditor('Line one\nLine two'))).toBe(
      'Line one\nLine two',
    )
  })
})
