'use client'

import {
  Textarea as ChakraTextarea,
  type TextareaProps as ChakraTextareaProps,
} from '@chakra-ui/react'
import * as React from 'react'

import {
  formControlFieldInteraction,
  formControlUnderlineDisabled,
  sdlMotion,
} from '@/theme/styles'
import {
  formControlInvalidFieldProps,
  useFormFieldControlProps,
} from '../FormField/formFieldContext'

export type TextareaProps = ChakraTextareaProps

/**
 * SDL multiline text field. An underline field like {@link Input} (FE-672):
 * no box, the text flush with the label, a rule under the last line. A chat's
 * message box is the exception: it adds `messageBoxField` (FE-703).
 *
 * Focus thickens the rule in `border.focus` (`formControlFieldInteraction`),
 * so keyboard users get WCAG 2.2 AA focus visibility. Errors are tied to the field via `aria-describedby` /
 * `aria-invalid` rather than relying on the placeholder as a label — always
 * pair with a persistent {@link FormField} `<label>`.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ disabled, required, id, ...props }, ref) {
    const control = useFormFieldControlProps({
      id,
      disabled,
      required,
      'aria-describedby': props['aria-describedby'],
    })

    return (
      <ChakraTextarea
        ref={ref}
        pointerEvents="auto"
        // A textarea is inline-block by default: in a block it leaves a line's
        // descender (7px) under it, so a helper or a count would sit 11px
        // under the field, not the 4 of the form spacing (FE-481).
        display="block"
        w="full"
        // Three lines to start; it grows with the text where the browser
        // supports `field-sizing`, and can be dragged taller anywhere.
        minH="96px"
        resize="vertical"
        css={{ fieldSizing: 'content' }}
        px={0}
        py={2.5}
        color="text.default"
        fontFamily="body"
        transitionTimingFunction={sdlMotion.easing.standard}
        _placeholder={{ color: 'text.subtle' }}
        {...formControlFieldInteraction}
        _disabled={{
          ...formControlUnderlineDisabled,
          color: 'text.subtle',
          opacity: 1,
        }}
        {...formControlInvalidFieldProps(control.invalid)}
        {...props}
        id={control.id}
        disabled={control.disabled}
        required={control.required}
        aria-describedby={control['aria-describedby']}
        aria-invalid={control['aria-invalid']}
      />
    )
  },
)

Textarea.displayName = 'Textarea'
