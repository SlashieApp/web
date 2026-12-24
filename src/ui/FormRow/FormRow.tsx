'use client'

import { Box, Grid, type GridProps } from '@chakra-ui/react'

export type FormRowProps = GridProps & {
  /**
   * One under another, a field gap apart, while the row itself is narrower
   * than 28rem (names on a phone). Otherwise the fields always sit side by
   * side.
   */
  stacksWhenNarrow?: boolean
}

/**
 * SDL form row: fields side by side, `formSpace.inlineGap` (12) apart and of
 * equal width (Min and Max, From and To, First and Last name). Rows align to
 * the top, so an error under one field does not stretch the other.
 */
export function FormRow({
  stacksWhenNarrow = false,
  css,
  ...props
}: FormRowProps) {
  const row = (
    <Grid
      w="full"
      gridAutoFlow="column"
      gridAutoColumns="minmax(0, 1fr)"
      gap="form.inlineGap"
      alignItems="start"
      css={
        stacksWhenNarrow
          ? [
              {
                '@container (width < 28rem)': {
                  gridAutoFlow: 'row',
                  gap: 'form.fieldGap',
                },
              },
              css,
            ]
          : css
      }
      {...props}
    />
  )
  // A box cannot ask its own width, so the row that stacks has one round it.
  return stacksWhenNarrow ? (
    <Box w="full" containerType="inline-size">
      {row}
    </Box>
  ) : (
    row
  )
}
