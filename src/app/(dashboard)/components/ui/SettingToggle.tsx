'use client'

import { Switch } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { touchTargetCss } from '@/theme/styles'

import { SettingRow } from './SettingRow'

export type SettingToggleProps = {
  label: string
  /**
   * One line under the label: what it does, or why it can't change now, with
   * a button that may put that right. It sits outside the switch's label.
   */
  description: ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}

/** A labelled on/off setting row (Account notifications, Profile visibility). */
export function SettingToggle({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: SettingToggleProps) {
  return (
    <SettingRow label={label} description={description}>
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(details) => onChange(details.checked)}
        // The switch is 40x20: a finger gets 44x44. The root is a label, so
        // a tap on the grown area toggles it.
        css={{ position: 'relative', ...touchTargetCss }}
      >
        {/* The visible label sits outside Switch.Root: name the input. */}
        <Switch.HiddenInput aria-label={label} />
        <Switch.Control _checked={{ bg: 'action.primary' }}>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Root>
    </SettingRow>
  )
}
