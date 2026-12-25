'use client'

import { useEffect } from 'react'

import { watchKeyboard } from '@/utils/watchKeyboard'

/** Once for the whole site: tells the bars on the edge of the screen about the on-screen keyboard. */
export function KeyboardWatcher() {
  useEffect(() => watchKeyboard(), [])
  return null
}
