'use client'

import { Box, Input as ChakraInput, HStack } from '@chakra-ui/react'
import { type Ref, useState } from 'react'
import { LuMinus, LuPlus } from 'react-icons/lu'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure } from '@/theme/styles'
import {
  formControlFieldRingless,
  formControlInvalidUnderlineStyles,
  formControlUnderlineShell,
} from '@/theme/system'
import { cleanPoundsText, poundsText, steppedPounds } from '@/utils/poundsInput'
import { formatPriceAmount } from '@/utils/price'

import { useFormFieldControlProps } from '../FormField/formFieldContext'
import { IconButton } from '../IconButton/IconButton'
import bag from './i11n.json'

/** What one press of minus or plus moves the amount by, in pounds. */
const STEP = 5

export type AmountStepperProps = {
  /** As typed, without the pound sign: "85", "61.50", "1,500". */
  value: string
  onChange: (value: string) => void
  /** Where plus starts when nothing is typed yet: the customer's budget. */
  startAt?: number | null
  placeholder?: string
  /** Reaches the text field, to focus it when the amount is missing. */
  ref?: Ref<HTMLInputElement>
}

/**
 * The figure steps down as it grows, so a long amount stays between the two
 * buttons on a phone: "£1,250" at 48, "£12,500" at 36, "£12,500.50" at 28.
 */
function figureSize(length: number) {
  if (length <= 6) return '5xl'
  if (length <= 8) return '4xl'
  return '3xl'
}

/**
 * An amount in pounds as one large figure to type in, with a round minus and
 * plus beside it that move it by £5 (step 3 of the new design, Ryan 22 Dec
 * 2026). It is the price on Send a quote.
 *
 * It is an underline field like every other (FE-672), so it keeps the rule
 * under the figure and takes its name, helper and error from the `FormField`
 * around it. The pound sign is part of the text, so the whole amount is
 * centred and a screen reader reads "£85".
 *
 * A press of minus or plus is read out (politely): the figure changes away
 * from where the focus is. Typing is not, as the field already says it.
 */
export function AmountStepper({
  value,
  onChange,
  startAt,
  placeholder = '£0',
  ref,
}: AmountStepperProps) {
  const t = useI11n(bag)
  const { invalid, ...control } = useFormFieldControlProps()
  // The amount the last press reached; empty again once something is typed.
  const [pressed, setPressed] = useState('')
  const step = formatPriceAmount(STEP)
  const less = steppedPounds(value, -STEP)
  const more = steppedPounds(value, STEP, startAt)
  const shown = value ? `£${value}` : ''

  const press = (next: number | null) => {
    if (next === null) return
    onChange(poundsText(next))
    setPressed(formatPriceAmount(next))
  }

  return (
    <HStack w="full" gap="form.inlineGap" align="center">
      <IconButton
        type="button"
        variant="outline"
        boxSize="form.controlHeight"
        flexShrink={0}
        aria-label={formatMessage(t.less, { amount: step })}
        disabled={control.disabled || less === null}
        onClick={() => press(less)}
      >
        <LuMinus size={20} aria-hidden />
      </IconButton>
      <Box
        flex={1}
        minW={0}
        h="72px"
        display="flex"
        {...formControlUnderlineShell}
        {...formControlInvalidUnderlineStyles(invalid)}
      >
        <ChakraInput
          ref={ref}
          {...control}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          value={shown}
          placeholder={placeholder}
          onChange={(event) => {
            setPressed('')
            onChange(cleanPoundsText(event.target.value))
          }}
          h="full"
          px={0}
          borderWidth={0}
          boxShadow="none"
          bg="transparent"
          textAlign="center"
          color="text.default"
          _placeholder={{ color: 'text.subtle' }}
          _disabled={{ color: 'text.subtle', cursor: 'not-allowed' }}
          {...formControlFieldRingless}
          {...sdlFigure}
          fontSize={figureSize(shown.length)}
          letterSpacing="-0.035em"
        />
      </Box>
      <IconButton
        type="button"
        variant="outline"
        boxSize="form.controlHeight"
        flexShrink={0}
        aria-label={formatMessage(t.more, { amount: step })}
        disabled={control.disabled}
        onClick={() => press(more)}
      >
        <LuPlus size={20} aria-hidden />
      </IconButton>
      <Box as="span" srOnly aria-live="polite">
        {pressed}
      </Box>
    </HStack>
  )
}
