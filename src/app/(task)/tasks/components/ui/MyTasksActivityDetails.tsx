'use client'

import { Box, HStack, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import {
  LuCalendar,
  LuCircleCheck,
  LuFlame,
  LuMapPin,
  LuMessageSquare,
  LuWallet,
} from 'react-icons/lu'

import { shownTaskCategory } from '@/app/(task)/helpers/taskCategories'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure } from '@/theme/styles'
import { ProgressBar } from '@ui'

import {
  type AchievementPanel,
  type AchievementQuotes,
  categoryMixShares,
} from '../../helpers/taskAchievements'
import bag from '../../i11n.json'

type Copy = (typeof bag)['en']['achievements']

type StatTile = {
  key: string
  label: string
  value: string
  icon: ReactNode
}

function quotesValue(quotes: AchievementQuotes | null, copy: Copy): string {
  if (!quotes) return copy.statEmpty
  if (quotes.kind === 'unlimited') return copy.quotesUnlimited
  if (quotes.kind === 'ofCap') {
    return formatMessage(copy.quotesOfCap, {
      used: quotes.used,
      cap: quotes.cap,
    })
  }
  return String(quotes.count)
}

function streakValue(weeks: number | null, copy: Copy): string {
  if (weeks == null) return copy.statEmpty
  if (weeks === 1) return copy.streakWeeksOne
  return formatMessage(copy.streakWeeks, { count: weeks })
}

function statTiles(panel: AchievementPanel, copy: Copy): StatTile[] {
  const empty = copy.statEmpty
  const count = (value: number | null) =>
    value == null ? empty : String(value)
  const agreed = panel.agreedTotalLabel ?? empty
  if (panel.role === 'worker') {
    return [
      {
        key: 'completed',
        label: copy.completedJobs,
        value: count(panel.completedCount),
        icon: <LuCircleCheck size={18} strokeWidth={2} />,
      },
      {
        key: 'quotes',
        label: copy.quotesCap,
        value: quotesValue(panel.quotes, copy),
        icon: <LuMessageSquare size={18} strokeWidth={2} />,
      },
      {
        key: 'agreed',
        label: copy.agreedTotals,
        value: agreed,
        icon: <LuWallet size={18} strokeWidth={2} />,
      },
      {
        key: 'streak',
        label: copy.streak,
        value: streakValue(panel.streakWeeks, copy),
        icon: <LuFlame size={18} strokeWidth={2} />,
      },
    ]
  }
  return [
    {
      key: 'hosted',
      label: copy.hostedCompleted,
      value: count(panel.completedCount),
      icon: <LuCalendar size={18} strokeWidth={2} />,
    },
    {
      key: 'quotes',
      label: copy.quotesReceivedLabel,
      value: quotesValue(panel.quotes, copy),
      icon: <LuMessageSquare size={18} strokeWidth={2} />,
    },
    {
      key: 'agreed',
      label: copy.agreedTotals,
      value: agreed,
      icon: <LuWallet size={18} strokeWidth={2} />,
    },
    {
      key: 'location',
      label: copy.mostUsed,
      value: panel.location ?? empty,
      icon: <LuMapPin size={18} strokeWidth={2} />,
    },
  ]
}

/** A tile as narrow as a 320 phone's steps a long value down, or it breaks. */
const inNarrowTile = (fontSize: 'xs' | 'md') => ({
  '@container (width < 8rem)': { fontSize },
})

function tileValueStyle(value: string) {
  if (value.length > 12) return { fontSize: 'sm', css: inNarrowTile('xs') }
  return {
    fontSize: 'xl',
    css: value.length > 8 ? inNarrowTile('md') : undefined,
  }
}

function ActivityStatGrid({ panel }: { panel: AchievementPanel }) {
  const t = useI11n(bag)
  const tiles = statTiles(panel, t.achievements)
  return (
    <SimpleGrid columns={2} gap={3}>
      {tiles.map((tile) => (
        <Stack
          key={tile.key}
          h="full"
          gap={1}
          p={3}
          borderRadius="lg"
          bg="bg.subtle"
          minW={0}
          containerType="inline-size"
        >
          <Box color="status.success.fg" aria-hidden display="inline-flex">
            {tile.icon}
          </Box>
          <Text fontSize="xs" color="text.muted" lineHeight="1.3">
            {tile.label}
          </Text>
          <Text
            {...tileValueStyle(tile.value)}
            // At the foot: a row's values line up when one label takes two lines.
            mt="auto"
            {...sdlFigure}
            color="text.default"
            lineHeight="1.2"
            lineClamp={2}
          >
            {tile.value}
          </Text>
        </Stack>
      ))}
    </SimpleGrid>
  )
}

/** One bar per kind of work; the name, count and percent say it in text. */
function CategoryBars({ panel }: { panel: AchievementPanel }) {
  const t = useI11n(bag)
  const locale = useLocale()
  const shares = categoryMixShares(panel.categoryMix)
  if (shares.length === 0) return null
  const labels = shares.map((share) => share.label)
  return (
    <Stack gap={3}>
      <Text fontSize="sm" fontWeight={500} color="text.default">
        {t.achievements.categoryMix}
      </Text>
      {shares.map((share) => (
        <Stack key={share.category} gap={1}>
          <HStack gap={2} minW={0}>
            <Text
              fontSize="sm"
              color="text.default"
              lineClamp={2}
              overflowWrap="anywhere"
              flex={1}
              minW={0}
            >
              {shownTaskCategory(share.label, locale, labels)}
            </Text>
            <Text
              fontSize="sm"
              color="text.muted"
              fontVariantNumeric="tabular-nums"
              flexShrink={0}
            >
              {share.count} · {share.percent}%
            </Text>
          </HStack>
          <ProgressBar value={share.percent} aria-hidden />
        </Stack>
      ))}
    </Stack>
  )
}

export type MyTasksActivityDetailsProps = {
  panels: readonly AchievementPanel[]
}

/**
 * Owner activity detail per role: the stats (streak and agreed totals among
 * them), a bar per kind of work and the worker's place. Only the owner's public
 * profile shows it (`PublicProfileAchievements`,
 * `/profile/[ownUserId]#achievements`); My tasks no longer has a Your activity
 * view.
 */
export function MyTasksActivityDetails({
  panels,
}: MyTasksActivityDetailsProps) {
  const t = useI11n(bag)

  return (
    <Stack gap={6}>
      {panels.map((panel) => {
        const roleLabel =
          panel.role === 'worker'
            ? t.achievements.worker
            : t.achievements.customer
        const locationLabel =
          panel.role === 'worker'
            ? t.achievements.mostWorked
            : t.achievements.mostUsed
        const emptyCopy =
          panel.role === 'worker'
            ? t.achievements.emptyWorker
            : t.achievements.emptyCustomer
        const showEmpty =
          panel.sparse && !panel.quotes && panel.streakWeeks == null
        return (
          <Stack key={panel.role} gap={4}>
            <Text as="h3" fontSize="sm" fontWeight={500} color="text.default">
              {roleLabel}
            </Text>
            <ActivityStatGrid panel={panel} />
            {showEmpty ? (
              <Text fontSize="sm" color="text.muted" lineHeight="1.5">
                {emptyCopy}
              </Text>
            ) : null}
            <CategoryBars panel={panel} />
            {panel.role === 'worker' && panel.location ? (
              <Stack gap={0}>
                <Text fontSize="xs" fontWeight={500} color="text.muted">
                  {locationLabel}
                </Text>
                <Text fontSize="sm" color="text.default">
                  {panel.location}
                </Text>
              </Stack>
            ) : null}
          </Stack>
        )
      })}
    </Stack>
  )
}
