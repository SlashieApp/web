'use client'

import { Box } from '@chakra-ui/react'
import { useState } from 'react'
import { LuDownload } from 'react-icons/lu'

import { useLocale } from '@/i18n/LocaleProvider'
import type { AppLocale } from '@/i18n/locales'
import { useI11n } from '@/i18n/useI11n'
import { isMobileOs, tryOpenApp } from '@/utils/nativeApp'

import { Button, type UiButtonProps } from '../Button/Button'
import { GetAppDialog } from './GetAppDialog'
import bag from './i11n.json'

/**
 * How narrow the button's place may get before it gives way: under `tight` its
 * sides go from 12 to 6, under `icon` it shows an icon and keeps its words for
 * screen readers. It follows how long the words are, so it is set per language.
 */
const GIVES_WAY: Record<AppLocale, { tight: string; icon: string }> = {
  // 52 of words and a 1px line each side: 78 wide, 66 with tight sides. The
  // last 2 may come out of the gap beside it, so that a 320 phone reads words.
  en: { tight: '4.875rem', icon: '4rem' },
  // 84 of words: 110 wide, 98 with tight sides.
  'zh-hk': { tight: '6.875rem', icon: '6.125rem' },
}

/**
 * Get app: a phone or tablet tries the Slashie app and shows the coming-soon
 * modal if it doesn't open; a PC gets the modal with a QR code straight away.
 *
 * Beside something it must not touch (the logo on Search), put it in a box with
 * a width and `containerType="inline-size"`: it fits itself to that box. With
 * no such box it never changes.
 */
export function GetAppButton(props: Omit<UiButtonProps, 'onClick' | 'css'>) {
  const t = useI11n(bag)
  const givesWay = GIVES_WAY[useLocale()]
  const [dialog, setDialog] = useState<'closed' | 'pc' | 'phone'>('closed')

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        flexShrink={0}
        {...props}
        css={{ [`@container (width < ${givesWay.tight})`]: { px: 1.5 } }}
        onClick={() => {
          if (isMobileOs(navigator.userAgent, navigator.maxTouchPoints)) {
            tryOpenApp(() => setDialog('phone'))
          } else {
            setDialog('pc')
          }
        }}
      >
        <Box
          as="span"
          aria-hidden
          display="none"
          css={{
            [`@container (width < ${givesWay.icon})`]: {
              display: 'inline-flex',
            },
          }}
        >
          <LuDownload />
        </Box>
        <Box
          as="span"
          css={{ [`@container (width < ${givesWay.icon})`]: { srOnly: true } }}
        >
          {t.getApp}
        </Box>
      </Button>
      <GetAppDialog
        open={dialog !== 'closed'}
        onOpenChange={(open) => {
          if (!open) setDialog('closed')
        }}
        showQr={dialog === 'pc'}
      />
    </>
  )
}
