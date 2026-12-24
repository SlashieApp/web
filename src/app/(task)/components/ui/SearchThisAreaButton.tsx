'use client'

import { useI11n } from '@/i18n/useI11n'
import { Button } from '@ui'

import bag from '../i11n.json'

export type SearchThisAreaButtonProps = {
  visible: boolean
  enabled: boolean
  position?: 'top' | 'bottom'
  leftInset?: string
  offsetX?: string
  onClick: () => void
}

export function SearchThisAreaButton({
  visible,
  enabled,

  onClick,
}: SearchThisAreaButtonProps) {
  const t = useI11n(bag)
  if (!visible || !enabled) return null

  return (
    <Button
      pointerEvents="auto"
      type="button"
      size="sm"
      boxShadow="e3"
      borderRadius="full"
      px={5}
      maxW="lg"
      mx="auto"
      flexShrink={0}
      onClick={onClick}
    >
      {t.searchThisArea}
    </Button>
  )
}
