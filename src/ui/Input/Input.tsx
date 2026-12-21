'use client'

import {
  Box,
  Input as ChakraInput,
  type InputProps as ChakraInputProps,
} from '@chakra-ui/react'
import type { ReactNode } from 'react'
import * as React from 'react'

import {
  formControlFieldRingless,
  formControlInvalidUnderlineStyles,
  formControlShellInteraction,
  formControlUnderlineDisabled,
  formControlUnderlineShell,
} from '@/theme/system'
import {
  formControlInvalidShellProps,
  useFormControlMinH,
  useFormFieldControlProps,
} from '../FormField/formFieldContext'

export type InputProps = ChakraInputProps & {
  /** Optional leading content (icon, text) inside the shell. */
  startElement?: ReactNode
  /** Optional trailing content (icon button, etc.) inside the shell. */
  endElement?: ReactNode
  /** Props merged onto the outer shell. */
  rootProps?: Omit<React.ComponentProps<typeof Box>, 'children'>
  /** A search field is a bordered pill; every other field is an underline. */
  pill?: boolean
}

/**
 * Text field with optional start/end slots. It is an underline field (FE-672,
 * the Log in look): no box, a rule under the text, the start slot flush left
 * and the end slot flush right. Focus thickens the rule in the focus colour.
 * The shell is 48px tall in a `FormField` (a form), 44px on its own.
 *
 * `pill` is the one boxed field, the search pill: a bordered, fully rounded
 * shell with the focus ring around it.
 *
 * The whole shell is the target (FE-481), as it is for {@link Select}: the
 * native input fills it edge to edge, so a press on the strip above and below
 * the text lands in the field, with the caret where it fell. Only a slot (an
 * icon, a button) is outside the target. On a pill the input also carries the
 * padding on any side that has no slot, and a caller's `rootProps` padding
 * applies to the sides that have one.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      startElement,
      endElement,
      rootProps,
      pill = false,
      disabled,
      required,
      id,
      ...inputProps
    },
    ref,
  ) {
    const { invalid, ...controlProps } = useFormFieldControlProps({
      id,
      disabled,
      required,
      'aria-describedby': inputProps['aria-describedby'],
    })
    const minH = useFormControlMinH()
    const hasStart = startElement != null
    const hasEnd = endElement != null
    const underline = !pill

    return (
      <Box
        pointerEvents="auto"
        display="flex"
        alignItems="stretch"
        gap={1}
        w="full"
        minH={minH}
        // An underline field has no padding: its slots sit flush with the
        // rule's ends. On the pill, a side with a slot keeps the shell's
        // padding; a side without is the input's own, so the input reaches
        // the border there.
        pl={underline ? 0 : hasStart ? 4 : 0}
        pr={underline ? 0 : hasEnd ? 3 : 0}
        {...(underline
          ? {
              ...formControlUnderlineShell,
              ...formControlInvalidUnderlineStyles(invalid),
              ...(controlProps.disabled ? formControlUnderlineDisabled : null),
            }
          : {
              borderRadius: 'full',
              borderWidth: '1px',
              borderColor: 'border.strong',
              bg: 'bg.surface',
              ...formControlShellInteraction,
              ...formControlInvalidShellProps(invalid),
              ...(controlProps.disabled
                ? {
                    bg: 'bg.subtle',
                    borderColor: 'border.default',
                    boxShadow: 'none',
                    cursor: 'not-allowed',
                    _hover: { borderColor: 'border.default' },
                  }
                : null),
            })}
        {...rootProps}
      >
        {startElement != null ? (
          <Box
            flexShrink={0}
            display="flex"
            alignItems="center"
            justifyContent="center"
            color="text.muted"
            pl={underline ? 0 : 1}
            pr={underline ? 2 : 1}
          >
            {startElement}
          </Box>
        ) : null}
        <ChakraInput
          ref={ref}
          {...inputProps}
          {...controlProps}
          flex={1}
          minW={0}
          borderWidth={0}
          boxShadow="none"
          bg="transparent"
          color="text.default"
          h="auto"
          minH={0}
          py={2.5}
          // An underline field's text is flush with the rule's ends; in the
          // pill it sits 20 from the border. Beside a slot it is 4 away.
          pl={hasStart ? 1 : underline ? 0 : 5}
          pr={hasEnd ? 1 : underline ? 0 : 4}
          // On Log in and Sign up the placeholder is the only visible name,
          // so it is `text.muted` (AA), not the fainter `text.subtle`.
          _placeholder={{ color: underline ? 'text.muted' : 'text.subtle' }}
          _disabled={{ color: 'text.subtle', cursor: 'not-allowed' }}
          {...formControlFieldRingless}
        />
        {endElement != null ? (
          <Box
            flexShrink={0}
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            {endElement}
          </Box>
        ) : null}
      </Box>
    )
  },
)

Input.displayName = 'Input'
