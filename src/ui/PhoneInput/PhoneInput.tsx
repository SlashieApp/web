'use client'

import { Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { sdlFigure } from '@/theme/styles'
import {
  DEFAULT_CALLING_CODE,
  combinePhoneParts,
  splitPhoneE164,
} from '@/utils/phoneCountries'

import { FormField } from '../FormField'
import { Input } from '../Input'

/**
 * SDL PhoneInput. A UK (+44) phone number field: one underline {@link Input}
 * (FE-672) whose start slot is the non-interactive dialling code, so the code
 * and the number share one rule. The input carries the focus state and the
 * touch target (48px in a field, 44px on its own).
 *
 * Wiring: pass `label` to wrap the field in a `FormField` for a persistent
 * `<label>` and helper/error text tied to the input via `aria-describedby`
 * (never rely on the placeholder as a label). Without `label`, the field falls
 * back to its `aria-label` so existing call sites keep working unchanged.
 */
export type PhoneInputProps = {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  id?: string
  name?: string
  'aria-label'?: string
  nationalPlaceholder?: string
  /** Persistent label. When set, the field is wrapped in a `FormField`. */
  label?: ReactNode
  /** Helper copy under the field (tied via `aria-describedby`). */
  helperText?: string
  /** Error message (sets the invalid state + `aria-describedby`). */
  errorText?: string
}

/** Non-interactive dialling-code prefix, in the field's start slot. */
function DialPrefix({ disabled }: { disabled: boolean }) {
  return (
    <Text
      data-dial-prefix=""
      fontSize="md"
      color="text.muted"
      {...sdlFigure}
      whiteSpace="nowrap"
      opacity={disabled ? 0.6 : 1}
      aria-hidden
    >
      {DEFAULT_CALLING_CODE}
    </Text>
  )
}

export function PhoneInput({
  value,
  onChange,
  disabled = false,
  id,
  name,
  'aria-label': ariaLabel,
  nationalPlaceholder = '7700 900123',
  label,
  helperText,
  errorText,
}: PhoneInputProps) {
  const parsed = splitPhoneE164(value)
  const national =
    parsed?.dial === DEFAULT_CALLING_CODE
      ? (parsed.national ?? '')
      : value.trim() &&
          !value
            .trim()
            .replace(/[\s()-]/g, '')
            .startsWith('+')
        ? (parsed?.national ?? '')
        : ''

  const hasLabel = label != null

  const field = (
    <Input
      startElement={<DialPrefix disabled={disabled} />}
      // With a label, let FormField own the id/label association.
      id={hasLabel ? undefined : id}
      name={name}
      aria-label={hasLabel ? undefined : (ariaLabel ?? 'UK mobile number')}
      value={national}
      inputMode="tel"
      autoComplete="tel-national"
      placeholder={nationalPlaceholder}
      onChange={(e) =>
        onChange(combinePhoneParts(DEFAULT_CALLING_CODE, e.target.value))
      }
      disabled={disabled}
    />
  )

  if (!hasLabel) return field

  return (
    <FormField
      label={label}
      helperText={helperText}
      errorText={errorText}
      disabled={disabled}
    >
      {field}
    </FormField>
  )
}
