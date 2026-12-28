'use client'

import { HStack, type StackProps, Text } from '@chakra-ui/react'
import { LuLock, LuSparkles } from 'react-icons/lu'

import { useI11n } from '@/i18n/useI11n'
import { Badge, Button } from '@ui'

import type { AskAiViewName } from './askAiView'
import bag from './i11n.json'

/**
 * Opens Ask AI (FE-769). Without Slashie Pro it shows as "Mark as urgent"
 * does: there, with the Pro tag and a lock, and not to be pressed.
 */
export function AskAiButton({
  view,
  about,
  onOpen,
  ...rowProps
}: {
  view: AskAiViewName
  about: 'task' | 'thread'
  onOpen: () => void
} & StackProps) {
  const t = useI11n(bag)
  if (view === 'askAi.off') return null
  const locked = view === 'askAi.locked'
  return (
    <HStack
      columnGap={3}
      rowGap={1}
      flexWrap="wrap"
      data-ask-ai={locked ? 'locked' : 'ready'}
      {...rowProps}
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={locked}
        aria-haspopup="dialog"
        onClick={onOpen}
        // Greyed it would lose its edge, and read as words with a tag.
        _disabled={{ borderColor: 'border.default' }}
        css={{ '& svg': { boxSize: '16px' } }}
      >
        <LuSparkles aria-hidden />
        {t.name}
        <Badge variant="premium" size="sm" shape="pill" aria-label={t.proLabel}>
          {t.pro}
        </Badge>
        {locked ? <LuLock aria-hidden /> : null}
      </Button>
      <Text fontSize="xs" color="text.muted" lineHeight="short">
        {t.helper[about]}
      </Text>
    </HStack>
  )
}
