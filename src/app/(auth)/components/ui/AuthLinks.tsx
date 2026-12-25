'use client'

import { HStack, type StackProps, chakra } from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'

import { LEGAL_CONTACT_EMAIL } from '@/content/legal/company'
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { LOCALE_LABELS } from '@/i18n/locales'
import { useI11n } from '@/i18n/useI11n'
import { TOUCH_MQ } from '@/theme/breakpoints'
import { minHitArea } from '@/theme/styles'
import { openCookieSettings } from '@/utils/analytics'
import { WORKER_SEARCH_HREF } from '@/utils/appRoutes'
import { Link } from '@ui'

import bag from '../i11n.json'

/**
 * For a finger every link and button is at least 44 by 44, and the rows touch
 * so two targets never overlap. A mouse sees the plain text row.
 */
const touchRowCss = {
  [`@media ${TOUCH_MQ}`]: {
    rowGap: 0,
    '& > a, & > button': {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: `${minHitArea}px`,
      minHeight: `${minHitArea}px`,
    },
  },
}

/**
 * The links row under every auth page: Find workers, Language, Terms, Privacy,
 * Cookie settings, Contact. Signed out on a phone, Account goes straight to
 * Log in (12 Oct), so this row is how a guest reaches the parts of the account
 * menu that need no account: the language and the cookie choice (FE-541, Ryan
 * 13 Nov) and Find workers, which has no place in the phone's dock (FE-711).
 * The app's row (`LegalLinks`) is the same.
 */
export function AuthLinks(props: StackProps) {
  const t = useI11n(bag).shell
  const locale = useLocale()
  const [languageOpen, setLanguageOpen] = useState(false)

  return (
    <>
      <HStack
        as="nav"
        aria-label={t.linksAria}
        justify="center"
        flexWrap="wrap"
        columnGap={5}
        rowGap={2}
        fontSize="sm"
        data-auth-links=""
        css={touchRowCss}
        {...props}
      >
        <Link href={WORKER_SEARCH_HREF} color="text.muted">
          {t.findWorkers}
        </Link>
        <ShellLinkButton onClick={() => setLanguageOpen(true)}>
          {formatMessage(t.language, { name: LOCALE_LABELS[locale].native })}
        </ShellLinkButton>
        <Link href="/terms" color="text.muted">
          {t.terms}
        </Link>
        <Link href="/privacy" color="text.muted">
          {t.privacy}
        </Link>
        <ShellLinkButton onClick={openCookieSettings}>
          {t.cookieSettings}
        </ShellLinkButton>
        <Link href={`mailto:${LEGAL_CONTACT_EMAIL}`} color="text.muted">
          {t.contact}
        </Link>
      </HStack>
      <LanguageSwitcher open={languageOpen} onOpenChange={setLanguageOpen} />
    </>
  )
}

/** A button in the links row, drawn like its links. */
function ShellLinkButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <chakra.button
      type="button"
      onClick={onClick}
      color="text.muted"
      fontSize="sm"
      cursor="pointer"
      bg="transparent"
      p={0}
      _hover={{ color: 'text.default' }}
      _focusVisible={{
        outline: '2px solid',
        outlineColor: 'border.focus',
        outlineOffset: '2px',
        borderRadius: 'sm',
      }}
    >
      {children}
    </chakra.button>
  )
}
