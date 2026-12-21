'use client'

import { Box, HStack, Stack, Text, Wrap, chakra } from '@chakra-ui/react'
import { useRef, useState } from 'react'
import { LuChevronDown, LuChevronUp, LuPlus } from 'react-icons/lu'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import {
  formSpace,
  hitAreaGrowth,
  sdlFocusRing,
  sdlMotion,
} from '@/theme/styles'
import { FormField, ProgressBar, Textarea } from '@ui'

import {
  BIO_MAX_CHARS,
  BIO_MIN_CHARS,
  textWeight,
} from '../../../helpers/workerSetupValidation'
import bag from '../../../i11n.json'

const ChipButton = chakra('button')

/** Under the minimum: too short; to 160: good; past that: great. */
function bioQuality(weight: number) {
  const percent = Math.min(100, Math.round((weight / 160) * 100))
  if (weight < BIO_MIN_CHARS)
    return { key: 'tooShort', tone: 'warning', percent } as const
  if (weight < 160) return { key: 'good', tone: 'success', percent } as const
  return { key: 'great', tone: 'success', percent: 100 } as const
}

export type WorkerSetupBioComposerProps = {
  value: string
  onChange: (bio: string) => void
  errorText?: string
}

/**
 * Guided bio: sentence starters, a quality meter and an example.
 *
 * Form spacing (FE-481): one composite field. The starters, the textarea, the
 * quality meter and the example are `labelToControl` (8) apart, the starters
 * wrap 8 apart, and the example toggle is a 20px line that is 44 to tap, so it
 * adds no space (it reaches up, and 4 down: the helper is 4 under the control).
 */
export function WorkerSetupBioComposer({
  value,
  onChange,
  errorText,
}: WorkerSetupBioComposerProps) {
  const copy = useI11n(bag).bio
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [exampleOpen, setExampleOpen] = useState(false)
  const quality = bioQuality(textWeight(value.trim()))

  const insertStarter = (starter: string) => {
    const current = value.trimEnd()
    const next = current ? `${current}\n${starter}` : starter
    if (next.length > BIO_MAX_CHARS) return
    onChange(next)
    textareaRef.current?.focus()
  }

  return (
    <FormField
      label={copy.label}
      helperText={copy.helper}
      errorText={errorText}
    >
      <Stack gap="form.labelToControl" w="full">
        <Wrap gap="form.alternativesGap">
          {copy.starters.map((starter) => (
            <ChipButton
              key={starter}
              type="button"
              aria-label={formatMessage(copy.insertStarter, {
                starter: starter.trim(),
              })}
              onClick={() => insertStarter(starter)}
              display="inline-flex"
              alignItems="center"
              gap={1.5}
              px={3.5}
              minH="44px"
              borderRadius="full"
              borderWidth="1px"
              borderColor="border.strong"
              bg="bg.surface"
              color="text.muted"
              fontSize="sm"
              fontWeight={500}
              cursor="pointer"
              transitionProperty="background-color, border-color, color"
              transitionDuration={sdlMotion.duration.base}
              transitionTimingFunction={sdlMotion.easing.standard}
              _hover={{
                bg: 'bg.subtle',
                borderColor: 'border.hover',
                color: 'text.default',
              }}
              _focusVisible={sdlFocusRing}
            >
              <LuPlus size={14} strokeWidth={2.5} aria-hidden />
              {starter.trim().replace(/[:：]$/, '')}…
            </ChipButton>
          ))}
        </Wrap>

        <Box position="relative" w="full">
          <Textarea
            ref={textareaRef}
            value={value}
            maxLength={BIO_MAX_CHARS}
            onChange={(e) => onChange(e.target.value)}
            placeholder={copy.placeholder}
            rows={6}
            pb={10}
            minH="140px"
            // The count sits in the bottom right corner, where the resize grip would be.
            resize="none"
          />
          <Text
            position="absolute"
            bottom={3}
            right={0}
            fontSize="xs"
            color="text.muted"
            pointerEvents="none"
            aria-hidden
          >
            {formatMessage(copy.count, {
              count: value.length,
              max: BIO_MAX_CHARS,
            })}
          </Text>
        </Box>

        <HStack gap={3} align="center">
          <Box flex={1}>
            <ProgressBar
              value={quality.percent}
              tone={quality.tone}
              size="sm"
              trackLabel={copy.qualityLabel}
            />
          </Box>
          <Text
            fontSize="xs"
            fontWeight={500}
            color={
              quality.tone === 'success' ? 'status.success.fg' : 'text.muted'
            }
            flexShrink={0}
          >
            {copy[quality.key]}
          </Text>
        </HStack>

        <Stack gap="form.labelToControl">
          <ChipButton
            type="button"
            onClick={() => setExampleOpen((open) => !open)}
            aria-expanded={exampleOpen}
            display="inline-flex"
            alignItems="center"
            alignSelf="flex-start"
            gap={1}
            fontSize="sm"
            lineHeight="20px"
            fontWeight={500}
            color="text.link"
            bg="transparent"
            cursor="pointer"
            borderRadius="md"
            _focusVisible={sdlFocusRing}
            // 44 to press, reaching up (into the 8 above it and the meter row)
            // and only `controlToHelper` (4) down: the helper sits 4 under the
            // control, and the even 12 and 12 a 20px line gets by default ran
            // into it (36 tall, 40 with the example open). Positioned, so the
            // grown target paints (and is hit) over the meter's track, which is
            // positioned too and comes earlier in the page.
            position="relative"
            {...hitAreaGrowth(20, 20, formSpace.controlToHelper)}
          >
            {exampleOpen ? copy.hideExample : copy.showExample}
            {exampleOpen ? (
              <LuChevronUp size={14} aria-hidden />
            ) : (
              <LuChevronDown size={14} aria-hidden />
            )}
          </ChipButton>
          {exampleOpen ? (
            <Box
              p={3.5}
              borderRadius="lg"
              bg="bg.subtle"
              borderWidth="1px"
              borderColor="border.default"
            >
              <Text fontSize="sm" color="text.muted" lineHeight="tall">
                {copy.example}
              </Text>
            </Box>
          ) : null}
        </Stack>
      </Stack>
    </FormField>
  )
}
