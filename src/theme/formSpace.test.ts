import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { darkSystem, lightSystem } from './chakraSystem'
import {
  formHelperTextStyle,
  formSpace,
  overlayDescriptionStyle,
  sdlSpace,
} from './styles'

/**
 * The form spacing table (wiki: Foundations-Form-Spacing, FE-481). The Expo app
 * pins the same literal table in `src/theme/formSpace.test.ts`: keys and values
 * stay identical across the two apps.
 */
const TABLE = {
  titleToSubtitle: 8,
  headerToBody: 24,
  labelToControl: 8,
  fieldGap: 20,
  controlToHelper: 4,
  helperGap: 4,
  bodyToAction: 20,
  actionToDivider: 24,
  dividerToAlternatives: 24,
  alternativesGap: 8,
  sectionGap: 32,
  sectionTitleToField: 12,
  inlineGap: 12,
  controlHeight: 48,
} as const

describe('formSpace', () => {
  it('is the spec table, key for key', () => {
    expect(formSpace).toEqual(TABLE)
  })

  it('sits on the existing 4px scale: no new step', () => {
    const steps = Object.values(sdlSpace) as number[]
    for (const [key, px] of Object.entries(formSpace)) {
      expect(steps, `${key} = ${px}`).toContain(px)
    }
  })
})

describe('the compact helper line', () => {
  // The spec says only "compact" (Helper text uses a compact line height so 4
  // reads as 4). On the web it is 20, the label's own line; the Expo app must
  // use the same number (its `formLineHeights.helper` was 18, which makes every
  // helper line 2 shorter than the web's and the form that much shorter).
  it('is 20 on the web: the label line', () => {
    expect(formHelperTextStyle.lineHeight).toBe('20px')
    expect(formHelperTextStyle.fontSize).toBe('sm')
  })
})

describe('the field label and its error (FE-481 round 4)', () => {
  const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
  const field = read('src/ui/FormField/FormField.tsx')
  const turnstile = read('src/app/(auth)/components/ui/TurnstileField.tsx')

  it('the shared label is 14 on a 20 line (left to the page it is 21), and the security check reads it', () => {
    expect(field).toMatch(/formControlLabelProps = \{[^}]*lineHeight: '20px'/)
    expect(field).toMatch(/formControlLabelProps = \{[^}]*fontSize: '14px'/)
    expect(turnstile).toContain('{...formControlLabelProps}')
    // Not its own 14 on the page's line.
    expect(turnstile).not.toContain('fontSize="sm"')
  })

  it('a field error is an alert, announced as it appears, and the label has an id the group can name itself by', () => {
    expect(field).toMatch(/<FieldErrorText[\s\S]*?role="alert"/)
    expect(field).toMatch(/<FieldErrorText[\s\S]*?aria-live="assertive"/)
    expect(field).toContain('id={labelId}')
    expect(field).toContain('labelId,')
  })
})

describe('form tokens in the Chakra system', () => {
  const gapKeys = Object.keys(TABLE).filter((key) => key !== 'controlHeight')

  it.each([
    ['light', lightSystem],
    ['dark', darkSystem],
  ] as const)(
    '%s: every gap is a spacing.form token at its rem value',
    (_mode, system) => {
      for (const key of gapKeys) {
        const px = TABLE[key as keyof typeof TABLE]
        expect(system.token(`spacing.form.${key}`), key).toBe(`${px / 16}rem`)
      }
    },
  )

  it.each([
    ['light', lightSystem],
    ['dark', darkSystem],
  ] as const)(
    '%s: the control height is a 48px sizes.form token',
    (_mode, system) => {
      expect(system.token('sizes.form.controlHeight')).toBe('48px')
    },
  )

  it('a form gap is a CSS variable, so a theme can still move it', () => {
    expect(lightSystem.token.var('spacing.form.fieldGap')).toBe(
      'var(--chakra-spacing-form-field-gap)',
    )
    expect(lightSystem.token.var('sizes.form.controlHeight')).toBe(
      'var(--chakra-sizes-form-control-height)',
    )
  })

  it('keeps the default spacing scale beside the form tokens', () => {
    expect(lightSystem.token('spacing.5')).toBe('1.25rem')
    expect(lightSystem.token('sizes.12')).toBe('3rem')
  })
})

describe('dialog and drawer frames read the form tokens (FE-481 overlay-chrome)', () => {
  // The frames' geometry is measured in the Modal and Drawer stories; these pin
  // that the numbers come from the tokens, and that no dividing line returns.
  const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
  const modal = read('src/ui/Modal/Modal.tsx')
  const drawer = read('src/ui/Drawer/Drawer.tsx')

  it.each([
    ['Modal', modal],
    ['Drawer', drawer],
  ] as const)(
    '%s: description 8 under the title, 24 to the first field, 20 to the bar',
    (_name, source) => {
      expect(source).toContain('gap="form.titleToSubtitle"')
      expect(source).toContain('form.bodyToAction')
      expect(source).toContain('{...overlayDescriptionStyle}')
    },
  )

  it('the Drawer body starts 24 under the header: the exact token, no expression', () => {
    expect(drawer).toContain('pt="form.headerToBody"')
  })

  it('the Modal body starts 24 under the header, or 8 when the description is its first block', () => {
    expect(modal).toMatch(
      /pt=(?:"form\.headerToBody"|\{[^}]*'form\.headerToBody'[^}]*\})/,
    )
  })

  it.each([
    ['Modal', modal],
    ['Drawer', drawer],
  ] as const)(
    '%s: no dividing line on the header or the footer',
    (_name, source) => {
      expect(source).not.toContain('borderTopWidth')
      expect(source).not.toContain('borderBottomWidth')
    },
  )

  it('the Modal body lays its direct children one field apart (20, not 24)', () => {
    expect(modal).toContain('gap="form.fieldGap"')
    expect(modal).not.toMatch(/<Stack\s+gap=\{6\}/)
  })

  it('the Modal description moves into the body when it cannot be pinned: 8 under the title, 24 to the next block', () => {
    // Pinned: the header's 8, then the body's 24. In the body: the body's top
    // padding is the 8, and the description's own margin is the 24.
    expect(modal).toContain(
      "pt={descriptionInBody ? 'form.titleToSubtitle' : 'form.headerToBody'}",
    )
    expect(modal).toContain(
      "mb={descriptionInBody ? 'form.headerToBody' : undefined}",
    )
    // One description element, so the dialog's accessible description is the
    // same wherever it is drawn.
    expect(modal.match(/<DialogDescription/g)).toHaveLength(1)
  })

  it('the Modal bar stays put: the body scrolls inside the dialog', () => {
    expect(modal).toContain('scrollBehavior="inside"')
  })

  it('the Modal scrolls as a whole only when the title block, the bar and a body do not fit: measured, not a fixed window height', () => {
    // No window-height media query: a short window that has the room keeps the
    // title and the bar fixed, as the app's Dialog does (FE-481 round 8).
    expect(modal).not.toContain('max-height')
    // (Its one media query is for reduced motion, not for the window.)
    expect(modal).not.toMatch(/@media[^{'"]*height/)
    expect(modal).toContain("overflowY={scrollsWhole ? 'auto' : 'hidden'}")
    expect(modal).toContain("flex={scrollsWhole ? '0 0 auto' : undefined}")
    expect(modal).toContain('flexShrink={0}')
  })

  it('the bar buttons are the form control height (48): no md (44) or lg (52) left in a bar', () => {
    // Modal: every footer button is a ModalButton (`size="form"`).
    expect(modal).toContain('<Button size="form"')
    expect(modal).not.toMatch(/<Button\b[^>]*variant=/)
    // Drawer: the frame's footer buttons.
    expect(drawer).not.toContain('size="lg"')
    expect(drawer.match(/size="form"/g)).toHaveLength(2)
    // A dialog that draws its own footer uses the same button.
    for (const file of [
      'src/app/(dashboard)/account/components/ui/DeleteAccountDialog.tsx',
      'src/app/(dashboard)/account/components/ui/LoginMethodDialogs.tsx',
    ]) {
      const source = read(file)
      expect(source, file).toContain('<ModalButton')
      expect(source, file).not.toContain('<Button')
    }
  })

  it('the Modal header is the Drawer header: close in the title row, title 28 under the top', () => {
    for (const source of [modal, drawer]) {
      expect(source).toContain(
        '<HStack align="center" justify="space-between" gap={3} pt={2}>',
      )
      expect(source).toContain('lineHeight="28px"')
      expect(source).toContain('unstyled')
      expect(source).toContain('my={-2}')
      // The close button is a bordered circle on the content's right edge
      // (FE-673), not a bare glyph whose target reaches into the padding.
      expect(source).not.toContain('me={-3}')
      expect(source).toContain('variant="outline"')
    }
  })

  it('the description style is muted 14px, weight 500 at most', () => {
    expect(overlayDescriptionStyle).toEqual({
      color: 'text.muted',
      fontSize: 'sm',
      lineHeight: 'tall',
      fontWeight: 500,
    })
  })
})

describe('one checkbox row (FE-481 tokens)', () => {
  // The row (the label's 20px lines, the 44px target that grows into the gaps,
  // the error 4 under it) is one piece, so auth and post a task cannot drift
  // apart.
  const sources = (dir: string): string[] =>
    readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap(
      (entry) => {
        const path = `${dir}/${entry.name}`
        if (entry.isDirectory()) return sources(path)
        return /\.tsx$/.test(entry.name) && !entry.name.includes('.stories.')
          ? [path]
          : []
      },
    )

  it('only FormCheckbox builds a Checkbox.Root', () => {
    const found = sources('src').filter((file) =>
      readFileSync(join(process.cwd(), file), 'utf8').includes('Checkbox.Root'),
    )
    expect(found).toEqual(['src/ui/FormCheckbox/FormCheckbox.tsx'])
  })

  it('the piece owns the row geometry and the error', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/ui/FormCheckbox/FormCheckbox.tsx'),
      'utf8',
    )
    expect(source).toContain('gap="form.controlToHelper"')
    expect(source).toContain('hitAreaGrowth(FORM_CHECKBOX_LINE_HEIGHT')
    expect(source).toContain('<FormErrorText id={errorId}>')
    expect(source).toContain('invalid={Boolean(errorText)}')
  })
})
