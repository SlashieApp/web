'use client'

import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { type ChangeEvent, type KeyboardEvent, useState } from 'react'
import { LuCheck, LuLocateFixed, LuSearch } from 'react-icons/lu'

import { useTaskBrowseData } from '@/app/(task)/context/TaskBrowseProvider'
import { MAX_SEARCH_RADIUS_MILES } from '@/app/(task)/helpers/taskMap'
import { useI11n } from '@/i18n/useI11n'
import {
  sdlEyebrow,
  sdlFigure,
  sdlFocusRing,
  touchTargetCss,
} from '@/theme/styles'
import { isComposing } from '@/utils/isComposing'
import { Button, Input, Slider } from '@ui'

import { useWorkerSearch } from '../../context/WorkerSearchProvider'
import {
  workersAreaFieldText,
  workersDistanceLabel,
} from '../../helpers/workerSearchHelpers'
import bag from '../../i11n.json'

export const WORKERS_FILTER_LABEL = sdlEyebrow

export function WorkersAreaInput() {
  const t = useI11n(bag)
  const {
    areaLocationInput,
    setAreaLocationInput,
    commitAreaLocationSearch,
    requestUseMyLocation,
  } = useTaskBrowseData()
  // Their own typing is shown as typed; a place Slashie named is translated.
  const [typing, setTyping] = useState(false)
  const commit = () => {
    setTyping(false)
    commitAreaLocationSearch()
  }

  return (
    <Input
      pill
      // On a narrow card the place name needs the decorative magnifier's room.
      rootProps={{
        css: {
          '@container (width < 23rem)': {
            '& > :has(> [data-area-magnifier])': { display: 'none' },
          },
        },
      }}
      startElement={
        <Box as="span" aria-hidden display="inline-flex" data-area-magnifier="">
          <LuSearch size={18} strokeWidth={2} />
        </Box>
      }
      endElement={
        <Button
          type="button"
          aria-label={t.useMyLocation}
          title={t.useMyLocation}
          display="flex"
          alignItems="center"
          justifyContent="center"
          minW={0}
          w={8}
          h={8}
          px={0}
          py={0}
          variant="ghost"
          color="text.muted"
          _hover={{ bg: 'bg.subtle', color: 'text.default' }}
          _focusVisible={sdlFocusRing}
          css={touchTargetCss}
          onClick={() => {
            void requestUseMyLocation()
          }}
        >
          <LuLocateFixed size={18} strokeWidth={2} aria-hidden />
        </Button>
      }
      value={
        typing ? areaLocationInput : workersAreaFieldText(areaLocationInput, t)
      }
      placeholder={t.areaPlaceholder}
      type="search"
      inputMode="search"
      autoComplete="off"
      aria-label={t.areaAriaLabel}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        setTyping(true)
        setAreaLocationInput(e.target.value)
      }}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter' || isComposing(e)) return
        e.preventDefault()
        commit()
      }}
      onBlur={commit}
    />
  )
}

/**
 * The skills and name search. In the filters drawer it is a labelled field of a
 * form, so it is `controlHeight` tall (`asField`, 48); in the search bar it is
 * the bar's own search, which keeps the 44px touch target.
 */
export function WorkersSkillsInput({ asField = false }: { asField?: boolean }) {
  const t = useI11n(bag)
  const { workerSearchInput, setWorkerSearchInput } = useWorkerSearch()

  return (
    <Input
      pill
      rootProps={asField ? { minH: 'form.controlHeight' } : undefined}
      startElement={
        <Box as="span" aria-hidden display="inline-flex">
          <LuSearch size={18} strokeWidth={2} />
        </Box>
      }
      value={workerSearchInput}
      placeholder={t.skillsPlaceholder}
      type="search"
      inputMode="search"
      autoComplete="off"
      aria-label={t.skillsAriaLabel}
      onChange={(e: ChangeEvent<HTMLInputElement>) =>
        setWorkerSearchInput(e.target.value)
      }
    />
  )
}

export function WorkersDistanceControl({
  layout,
}: {
  layout: 'inline' | 'block'
}) {
  const t = useI11n(bag)
  const { radiusMiles, setRadiusMiles } = useTaskBrowseData()
  const valueLabel = workersDistanceLabel(radiusMiles, t)

  const slider = (
    <Slider
      min={1}
      max={MAX_SEARCH_RADIUS_MILES}
      step={1}
      value={[radiusMiles]}
      aria-label={[t.distanceLabel]}
      onValueChange={(d) => {
        const next = d.value[0]
        if (typeof next === 'number') setRadiusMiles(next)
      }}
    />
  )

  if (layout === 'inline') {
    return (
      <HStack
        gap={2}
        // In the search bar's two rows the slider takes what is left of its
        // row; in one row it keeps to about 200.
        flex="1 1 0"
        minW="140px"
        css={{
          '@container (width >= 58rem)': {
            flex: '0 1 200px',
            maxWidth: '220px',
          },
        }}
        align="center"
      >
        <Text
          fontSize="sm"
          {...sdlFigure}
          color="text.default"
          whiteSpace="nowrap"
          flexShrink={0}
        >
          {valueLabel}
        </Text>
        <Box flex={1} minW="72px">
          {slider}
        </Box>
      </HStack>
    )
  }

  return (
    <Stack gap="form.labelToControl">
      {/* The label and the value share the label's 16px line and centre on
          it, so the row is one label tall and the 8 under it is measured from
          the label. */}
      <HStack justify="space-between" align="center">
        <Text {...WORKERS_FILTER_LABEL} mb={0}>
          {t.distanceLabel}
        </Text>
        <Text
          fontSize="sm"
          lineHeight="16px"
          {...sdlFigure}
          color="text.default"
        >
          {valueLabel}
        </Text>
      </HStack>
      {slider}
    </Stack>
  )
}

export function WorkersVerifiedToggle() {
  const t = useI11n(bag)
  const { verifiedOnly, setVerifiedOnly } = useWorkerSearch()

  return (
    <Button
      type="button"
      size="sm"
      variant={verifiedOnly ? 'primary' : 'secondary'}
      borderRadius="full"
      flexShrink={0}
      aria-pressed={verifiedOnly}
      onClick={() => setVerifiedOnly(!verifiedOnly)}
    >
      {verifiedOnly ? (
        <Box as="span" display="inline-flex" aria-hidden>
          <LuCheck size={14} strokeWidth={3} />
        </Box>
      ) : null}
      {t.verifiedOnly}
    </Button>
  )
}
