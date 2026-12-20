'use client'

import { Box, Heading, Text, chakra } from '@chakra-ui/react'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { LuArrowLeft } from 'react-icons/lu'

import loginBag from '@/app/(auth)/login/i11n.json'
import registerBag from '@/app/(auth)/register/i11n.json'

import { useAuthBack } from '@/app/(auth)/components/ui/AuthBackButton'
import { AuthLinks } from '@/app/(auth)/components/ui/AuthLinks'
import {
  type AuthEnter,
  type AuthEntry,
  SPLASH_HOLD_MS,
  enterFor,
} from '@/app/(auth)/helpers/authWave'
import { useI11n } from '@/i18n/useI11n'
import { STATUS_CARD_MAX_W } from '@/theme/pageContainer'
import { sdlFocusRing } from '@/theme/styles'
import { MARKETING_HOME } from '@/utils/appRoutes'
import { Link, Logo } from '@ui'

import bag from '../i11n.json'
import { AuthWaveBands, AuthWaveEdge } from './AuthWaveBands'
import { AuthWaveContext, type AuthWaveContextValue } from './AuthWaveContext'
import { authWaveFrameCss } from './authWaveStyles'

/**
 * Set once the splash has played in this tab, so coming back to Log in from
 * another auth page (or the app) opens straight onto the sheet.
 */
let splashPlayed = false

/** Play the splash again on the next mount (stories show it more than once a tab). */
export function replayAuthWaveSplash() {
  splashPlayed = false
}

/**
 * Log in and Sign up (FE-664): a dark header with drifting green bands over
 * a white sheet with a curved top. It lives in the auth layout, so it stays
 * mounted between /login and /register and morphs: the sheet rises on Sign
 * up, the crest moves across, the logo makes way for Back, and the new form
 * slides in from the side you are heading to.
 *
 * The header carries the page's title and subtitle (FE-668), in its lower
 * part just above the sheet's curve: the shell reads them from the page's own
 * copy, so they are in the first HTML and change with the morph.
 *
 * The first visit opens on a splash (the logo centred on the ink) that holds
 * while Log in checks a saved session (`AuthWaveHold`), then the sheet rises
 * and the page fades up in steps. Phones get the full-bleed version; from
 * `lg` it is a framed card the status card's width.
 */
export function AuthWaveShell({
  entry,
  children,
}: {
  entry: AuthEntry
  children: ReactNode
}) {
  const t = useI11n(bag)
  const login = useI11n(loginBag)
  const register = useI11n(registerBag)
  const onBack = useAuthBack()
  const [holds, setHolds] = useState(0)
  const [ready, setReady] = useState(splashPlayed)
  const [opened, setOpened] = useState(splashPlayed)
  if (!opened && ready && holds === 0) setOpened(true)

  const [shown, setShown] = useState<{ entry: AuthEntry; enter: AuthEnter }>({
    entry,
    enter: 'reveal',
  })
  if (shown.entry !== entry) setShown({ entry, enter: enterFor(entry) })

  const timerStarted = useRef(false)
  const onFrameRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || timerStarted.current) return
    timerStarted.current = true
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(
      () => {
        splashPlayed = true
        setReady(true)
      },
      reduce || splashPlayed ? 0 : SPLASH_HOLD_MS,
    )
  }, [])

  const wave = useMemo<AuthWaveContextValue>(
    () => ({
      opened,
      holdSplash: () => {
        setHolds((n) => n + 1)
        return () => setHolds((n) => n - 1)
      },
    }),
    [opened],
  )

  const heading = shown.entry === 'login' ? login : register
  const phase = opened ? 'open' : 'splash'
  const onSignUp = entry === 'register' && opened

  return (
    <AuthWaveContext.Provider value={wave}>
      <Box
        flex={1}
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent={{ lg: 'center' }}
        px={{ lg: 6 }}
        py={{ lg: 10 }}
      >
        <Box
          ref={onFrameRef}
          data-part="frame"
          data-phase={phase}
          data-entry={entry}
          data-holding={holds > 0 ? '' : undefined}
          css={authWaveFrameCss}
          w="full"
          flex={{ base: 1, lg: 'none' }}
          maxW={{ lg: STATUS_CARD_MAX_W }}
          minH={{ base: '100dvh', lg: '40rem' }}
          borderRadius={{ lg: '2xl' }}
          boxShadow={{ lg: 'e4' }}
        >
          <AuthWaveBands />
          <Box as="header" data-part="spacer">
            <Box key={shown.entry} data-part="heading" data-enter={shown.enter}>
              <Heading
                as="h1"
                fontFamily="heading"
                fontSize={{ base: '2xl', lg: '3xl' }}
                fontWeight={500}
                lineHeight="1.2"
                letterSpacing={{ base: '-0.02em', lg: '-0.025em' }}
                color="text.onBrand"
              >
                {heading.title}
              </Heading>
              <Text
                mt="form.titleToSubtitle"
                fontSize="sm"
                lineHeight="20px"
                color="text.onBrandMuted"
              >
                {heading.description}
              </Text>
            </Box>
          </Box>

          <Box data-part="logo" inert={onSignUp}>
            <Link
              href={MARKETING_HOME}
              aria-label={t.shell.home}
              display="inline-flex"
              minH="44px"
              alignItems="center"
              borderRadius="md"
              _hover={{ opacity: 0.92 }}
            >
              <Logo onDark h={{ base: '28px', lg: '30px' }} />
            </Link>
          </Box>

          <Box data-part="back" inert={!onSignUp}>
            <chakra.button
              type="button"
              onClick={onBack}
              display="inline-flex"
              alignItems="center"
              gap={2}
              minH="44px"
              px={3}
              borderRadius="full"
              bg="transparent"
              color="text.onBrand"
              fontSize="sm"
              fontWeight={500}
              cursor="pointer"
              _hover={{ bg: 'bg.glass' }}
              _focusVisible={sdlFocusRing}
            >
              <LuArrowLeft size={18} aria-hidden />
              {t.shell.back}
            </chakra.button>
          </Box>

          <Box as="output" data-part="splashLabel" aria-live="polite">
            {holds > 0 && !opened ? t.sessionLoading : null}
          </Box>

          <Box data-part="sheet" inert={!opened}>
            <AuthWaveEdge />
            <Box
              as="main"
              key={shown.entry}
              data-part="content"
              data-enter={shown.enter}
            >
              {children}
            </Box>
            <AuthLinks data-part="links" />
          </Box>
        </Box>
      </Box>
    </AuthWaveContext.Provider>
  )
}
