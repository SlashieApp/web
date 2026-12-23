'use client'

import { Box, HStack, Text } from '@chakra-ui/react'
import { LuLock } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { FormStack } from '@ui'
import { taskFieldError } from '../../../helpers/taskFieldError'
import bag from '../../../i11n.json'
import { TaskAreaChip } from '../TaskAreaChip'

export type CreateTaskLocationSectionProps = {
  /**
   * What workers see before accept (town at the pin); empty while looking up.
   * Left out on the create step, whose map says it under the pin.
   */
  publicArea?: string
  /** First map/location error (a copy key) from the form. */
  locationError?: string
  /** Current location was denied or unavailable. */
  locateUnavailable?: boolean
  /**
   * Edit task's one-page form: explain what workers see before accept (the
   * create flow says it in the pin step's description instead).
   */
  privacyCallout?: boolean
}

/**
 * What there is to say about the map (FE-70): the approximate area workers
 * see, a hint when current location is unavailable, and the map's error.
 * Nothing at all when there is none of them. The private exact address is
 * `CreateTaskAddressSection`.
 *
 * Form spacing (FE-481): the privacy note, the area chip, the hint and the
 * error are notes in a form, so each is a field group, `fieldGap` (20) apart.
 */
export function CreateTaskLocationSection({
  publicArea,
  locationError,
  locateUnavailable = false,
  privacyCallout = false,
}: CreateTaskLocationSectionProps) {
  const copy = useI11n(bag)
  const t = copy.location
  if (
    publicArea === undefined &&
    !privacyCallout &&
    !locateUnavailable &&
    !locationError
  ) {
    return null
  }

  return (
    <FormStack>
      {privacyCallout ? (
        <HStack
          align="flex-start"
          gap={2.5}
          p={3}
          borderRadius="lg"
          bg="bg.subtle"
          borderWidth="1px"
          borderColor="border.default"
        >
          <Box color="text.default" pt={0.5} flexShrink={0} aria-hidden>
            <LuLock size={16} />
          </Box>
          <Text fontSize="sm" color="text.default">
            {t.privacyCallout}
          </Text>
        </HStack>
      ) : null}
      {publicArea === undefined ? null : (
        <TaskAreaChip area={publicArea} alignSelf="flex-start" />
      )}

      {/* The error asks for the same thing, so it takes the hint's place. */}
      {locateUnavailable && !locationError ? (
        <Text fontSize="sm" color="text.muted">
          {t.locateUnavailable}
        </Text>
      ) : null}

      {locationError ? (
        // No field of its own: after Continue the note takes the focus.
        <Text
          fontSize="sm"
          color="status.danger.fg"
          role="alert"
          data-invalid=""
          tabIndex={-1}
          outline="none"
        >
          {taskFieldError(copy.errors, locationError)}
        </Text>
      ) : null}
    </FormStack>
  )
}
