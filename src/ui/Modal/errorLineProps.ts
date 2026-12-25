import type { ReactNode } from 'react'

/**
 * For a bar of buttons that says why its action failed: the reason takes the
 * whole first line and the buttons the next. Nothing changes without one.
 */
export const errorLineProps = (error: ReactNode) =>
  error ? ({ flexWrap: 'wrap', rowGap: 'form.alternativesGap' } as const) : null
