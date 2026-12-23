'use client'

import { HStack } from '@chakra-ui/react'
import type { UseFormRegister } from 'react-hook-form'
import { LuLock, LuMapPin } from 'react-icons/lu'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { Button, FormField, FormRow, FormSection, FormStack, Input } from '@ui'
import type { CreateTaskFormFieldValues } from '../../../createTaskFormSchema'
import {
  formatExactAddress,
  parseExactAddress,
} from '../../../helpers/exactAddress'
import { taskFieldError } from '../../../helpers/taskFieldError'
import bag from '../../../i11n.json'

export type CreateTaskAddressSectionProps = {
  /**
   * A section of its own, "Exact address" with who it is shared with: the
   * create flow's location step. Without it, only the fields (Edit task).
   */
  titled?: boolean
  register: UseFormRegister<CreateTaskFormFieldValues>
  /** Field errors (copy keys) from the form. */
  addressErrors?: {
    addressLine1?: string
    city?: string
    postcode?: string
  }
  /** The map's label for where the pin stands; empty until known. */
  pinAddress?: string
  /** Fill the lines from the pin, only when tapped. No button without it. */
  onUsePinAddress?: () => void
  /**
   * "Shared only with the worker you accept." under line 1, for edit's
   * form. A titled section says it once, under its title.
   */
  privacyHint?: boolean
}

/**
 * The exact address (FE-70): private, shared only with the worker the
 * poster accepts. "Use {address}" comes first and fills the lines from the
 * pin, only when tapped; then line 1, line 2, city beside county, postcode.
 */
export function CreateTaskAddressSection({
  titled = false,
  register,
  addressErrors,
  pinAddress = '',
  onUsePinAddress,
  privacyHint = false,
}: CreateTaskAddressSectionProps) {
  const copy = useI11n(bag)
  const t = copy.location
  // As the form will hold it: without "United Kingdom".
  const address = formatExactAddress(parseExactAddress(pinAddress))
  const withLock = (label: string) => (
    <HStack as="span" gap={1.5}>
      <LuLock size={14} aria-hidden />
      {label}
    </HStack>
  )

  const fields = (
    <>
      {onUsePinAddress ? (
        <Button
          type="button"
          variant="secondary"
          alignSelf="flex-start"
          h="auto"
          minH="form.controlHeight"
          py={2}
          whiteSpace="normal"
          textAlign="left"
          disabled={!address}
          onClick={onUsePinAddress}
        >
          <LuMapPin size={14} aria-hidden />
          {address
            ? formatMessage(t.usePinAddress, { address })
            : t.usePinAddressEmpty}
        </Button>
      ) : null}
      <FormField
        label={titled ? t.addressLine1 : withLock(t.addressLine1)}
        required
        helperText={privacyHint ? t.addressHelper : undefined}
        errorText={taskFieldError(copy.errors, addressErrors?.addressLine1)}
      >
        <Input
          {...register('addressLine1')}
          placeholder={t.addressLine1Placeholder}
          autoComplete="address-line1"
        />
      </FormField>
      <FormField label={t.addressLine2}>
        <Input
          {...register('addressLine2')}
          placeholder={t.addressLine2Placeholder}
          autoComplete="address-line2"
        />
      </FormField>
      <FormRow>
        <FormField
          label={t.city}
          required
          errorText={taskFieldError(copy.errors, addressErrors?.city)}
        >
          <Input
            {...register('city')}
            placeholder={t.cityPlaceholder}
            autoComplete="address-level2"
          />
        </FormField>
        <FormField label={t.county}>
          <Input
            {...register('county')}
            placeholder={t.countyPlaceholder}
            autoComplete="address-level1"
          />
        </FormField>
      </FormRow>
      <FormField
        label={t.postcode}
        required
        errorText={taskFieldError(copy.errors, addressErrors?.postcode)}
      >
        <Input
          {...register('postcode')}
          placeholder={t.postcodePlaceholder}
          autoComplete="postal-code"
          autoCapitalize="characters"
          spellCheck={false}
        />
      </FormField>
    </>
  )

  return titled ? (
    <FormSection
      title={withLock(t.addressLabel)}
      description={copy.steps.address.description}
    >
      {fields}
    </FormSection>
  ) : (
    <FormStack>{fields}</FormStack>
  )
}
