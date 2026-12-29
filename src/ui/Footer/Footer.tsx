'use client'

import {
  Accordion,
  Box,
  type BoxProps,
  Grid,
  HStack,
  Stack,
  Text,
  chakra,
} from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'
import { LuGithub, LuGlobe, LuLinkedin } from 'react-icons/lu'

import {
  COMPANY_LEGAL_NAME,
  COMPANY_NUMBER,
  COMPANY_REGISTERED_OFFICE,
  COMPANY_SITE_HREF,
  LEGAL_CONTACT_EMAIL,
} from '@/content/legal/company'
import { SLASHIE_GITHUB_URL, SLASHIE_LINKEDIN_URL } from '@/content/social'
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher'
import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { LOCALE_LABELS } from '@/i18n/locales'
import { useI11n } from '@/i18n/useI11n'
import { TOUCH_MQ } from '@/theme/breakpoints'
import { clearOfEdge, safeArea } from '@/theme/safeArea'
import { sdlEyebrow, sdlFocusRing, sdlMotion } from '@/theme/styles'
import { openCookieSettings } from '@/utils/analytics'
import { APP_HOME, SAFETY_HREF } from '@/utils/appRoutes'

import { BrandWave } from '../BrandWave'
import { FeedbackTrigger } from '../FeedbackDialog/FeedbackTrigger'
import { Link } from '../Link/Link'
import { Logo } from '../Logo/Logo'
import { PageContainer } from '../PageContainer'
import messages from './i11n.json'

/**
 * SDL site footer (cross-route chrome).
 *
 * - Default: a neutral band (`bg.subtle`, no green wash); brand block
 *   (tagline, language switch, the only language control guests have on
 *   phones, and social icons), then Product / Workers / Company / Support /
 *   Legal: columns on desktop, accordions below `lg` (FE-72 redesign). Then
 *   the company line, and the brand wave as a band that closes the page
 *   (FE-671).
 * - Minimal: compact copyright + legal row (legal pages, dashboard shells).
 */
export type UiFooterVariant = 'default' | 'minimal'

export type UiFooterProps = Omit<BoxProps, 'children'> & {
  variant?: UiFooterVariant
  /** Override the tagline shown under the brand mark (default variant only). */
  tagline?: string
  /** Override the copyright/meta line. */
  copyright?: string
}

const productHrefs = {
  search: APP_HOME,
  postTask: '/tasks/create',
  howItWorks: '/home#how-it-works',
  pricing: '/pricing',
} as const

const workerHrefs = {
  becomeWorker: '/worker/setup',
  findWorkers: '/workers',
} as const

const legalHrefs = {
  safety: SAFETY_HREF,
  terms: '/terms',
  privacy: '/privacy',
  cookies: '/cookies',
} as const

const linkMotion = {
  transitionProperty: 'color, background-color, border-color',
  transitionDuration: sdlMotion.duration.moderate,
  transitionTimingFunction: sdlMotion.easing.standard,
} as const

/**
 * A link or button row: 44px to tap below `lg` (the accordions) and wherever a
 * finger is one of the ways in, whatever the width (large tablets).
 */
const rowMinH = { base: '44px', lg: 'auto' } as const
const rowTouchCss = {
  [`@media ${TOUCH_MQ}`]: { minHeight: '44px' },
} as const

const externalLinkProps = {
  target: '_blank',
  rel: 'noopener noreferrer',
} as const

function ColumnLabel({ children }: { children: string }) {
  return (
    <Text {...sdlEyebrow} mb={1}>
      {children}
    </Text>
  )
}

export function Footer({
  variant = 'default',
  tagline,
  copyright,
  ...boxProps
}: UiFooterProps) {
  const t = useI11n(messages)
  const resolvedTagline = tagline ?? t.tagline
  // Shown with `suppressHydrationWarning`: a page made at build time in December
  // is still read in January.
  const resolvedCopyright =
    copyright ?? formatMessage(t.copyright, { year: new Date().getFullYear() })
  const registrationLine = formatMessage(t.registration, {
    company: COMPANY_LEGAL_NAME,
    number: COMPANY_NUMBER,
    office: COMPANY_REGISTERED_OFFICE,
  })
  const locale = useLocale()
  const [languageOpen, setLanguageOpen] = useState(false)
  const languageButton = (
    <FooterLanguageButton
      label={formatMessage(t.language, { name: LOCALE_LABELS[locale].native })}
      onOpen={() => setLanguageOpen(true)}
    />
  )

  const linkItems = (links: readonly { label: string; href: string }[]) =>
    links.map((link) => (
      <FooterLink key={link.href} href={link.href}>
        {link.label}
      </FooterLink>
    ))

  const legalLinks = [
    { label: t.legal.terms, href: legalHrefs.terms },
    { label: t.legal.privacy, href: legalHrefs.privacy },
    { label: t.legal.cookies, href: legalHrefs.cookies },
  ] as const

  const cookieSettings = (
    <FooterLinkButton key="cookie-settings" onClick={openCookieSettings}>
      {t.legal.cookieSettings}
    </FooterLinkButton>
  )

  const groups: FooterGroup[] = [
    {
      key: 'product',
      label: t.columns.product,
      items: linkItems([
        { label: t.product.search, href: productHrefs.search },
        { label: t.product.postTask, href: productHrefs.postTask },
        { label: t.product.howItWorks, href: productHrefs.howItWorks },
        { label: t.product.pricing, href: productHrefs.pricing },
      ]),
    },
    {
      key: 'workers',
      label: t.columns.workers,
      items: linkItems([
        { label: t.workers.becomeWorker, href: workerHrefs.becomeWorker },
        { label: t.workers.findWorkers, href: workerHrefs.findWorkers },
      ]),
    },
    {
      key: 'company',
      label: t.columns.company,
      items: linkItems([
        { label: t.company.about, href: COMPANY_SITE_HREF },
        { label: t.company.contact, href: `mailto:${LEGAL_CONTACT_EMAIL}` },
      ]),
    },
    {
      key: 'support',
      label: t.columns.support,
      items: [
        ...linkItems([{ label: t.legal.safety, href: legalHrefs.safety }]),
        <FeedbackTrigger key="feedback" variant="footer" />,
      ],
    },
    {
      key: 'legal',
      label: t.columns.legal,
      items: [...linkItems(legalLinks), cookieSettings],
    },
  ]

  const socialLinks = [
    { label: t.connect.linkedin, href: SLASHIE_LINKEDIN_URL, icon: LuLinkedin },
    { label: t.connect.github, href: SLASHIE_GITHUB_URL, icon: LuGithub },
  ] as const

  const legalRow = (
    <HStack
      gap={4}
      flexWrap="wrap"
      css={{
        // Fingers: every item 44px tall, and the wrapped lines touch.
        [`@media ${TOUCH_MQ}`]: {
          rowGap: 0,
          '& > a, & > button': {
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: '44px',
          },
        },
      }}
    >
      <FeedbackTrigger variant="footerMeta" />
      {[{ label: t.legal.safety, href: legalHrefs.safety }, ...legalLinks].map(
        (link) => (
          <Link
            key={link.href}
            href={link.href}
            tone="muted"
            fontSize="sm"
            color="text.muted"
            {...linkMotion}
          >
            {link.label}
          </Link>
        ),
      )}
      <FooterLinkButton
        onClick={openCookieSettings}
        fontWeight={400}
        color="text.muted"
        minH="auto"
      >
        {t.legal.cookieSettings}
      </FooterLinkButton>
    </HStack>
  )

  const surface = variant === 'minimal' ? 'bg.canvas' : 'bg.subtle'

  return (
    <Box
      as="footer"
      position="relative"
      overflow="hidden"
      bg={surface}
      borderTopWidth="1px"
      borderColor="border.default"
      {...boxProps}
    >
      <PageContainer
        position="relative"
        zIndex={1}
        // The last thing on its pages, so it clears a phone's home bar. The
        // default one ends in the wave.
        {...(variant === 'minimal'
          ? { pt: 6, pb: clearOfEdge(safeArea.bottom, 6) }
          : { py: { base: 10, md: 12 } })}
      >
        {variant === 'minimal' ? (
          <Stack gap={3}>
            <HStack
              justify="space-between"
              flexWrap="wrap"
              gap={4}
              fontSize="sm"
              color="text.muted"
            >
              <Text suppressHydrationWarning>{resolvedCopyright}</Text>
              {legalRow}
            </HStack>
            <Text fontSize="xs" color="text.muted">
              {registrationLine}
            </Text>
            {/* Legal pages use this variant: keep the language switch. */}
            {languageButton}
          </Stack>
        ) : (
          <Stack gap={{ base: 8, lg: 12 }}>
            <Grid
              templateColumns={{
                base: 'minmax(0, 1fr)',
                lg: 'minmax(0, 1.3fr) repeat(5, minmax(0, 0.75fr))',
              }}
              gap={{ base: 8, lg: 8 }}
              alignItems="flex-start"
            >
              <Stack gap={3} maxW="md">
                <Logo />
                <Text fontSize="sm" color="text.muted" lineHeight="tall">
                  {resolvedTagline}
                </Text>
                <Text fontSize="xs" color="text.muted" lineHeight="tall">
                  {t.openSourceNote}
                </Text>
                {languageButton}
                <HStack gap={1} ml={-2.5}>
                  {socialLinks.map((link) => {
                    const Icon = link.icon
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-label={link.label}
                        title={link.label}
                        {...externalLinkProps}
                        display="inline-flex"
                        alignItems="center"
                        justifyContent="center"
                        boxSize="44px"
                        borderRadius="full"
                        color="text.muted"
                        _hover={{ color: 'text.link', bg: 'bg.surface' }}
                        {...linkMotion}
                      >
                        <Icon size={18} aria-hidden />
                      </Link>
                    )
                  })}
                </HStack>
              </Stack>

              {groups.map((group) => (
                <Box key={group.key} display={{ base: 'none', lg: 'block' }}>
                  <FooterColumn label={group.label}>{group.items}</FooterColumn>
                </Box>
              ))}

              <Accordion.Root
                multiple
                collapsible
                variant="plain"
                display={{ base: 'block', lg: 'none' }}
                borderTopWidth="1px"
                borderColor="border.default"
              >
                {groups.map((group) => (
                  <Accordion.Item
                    key={group.key}
                    value={group.key}
                    borderBottomWidth="1px"
                    borderColor="border.default"
                  >
                    <Accordion.ItemTrigger
                      minH="52px"
                      cursor="pointer"
                      fontSize="sm"
                      fontWeight={500}
                      color="text.default"
                      _focusVisible={sdlFocusRing}
                    >
                      <Text as="span" flex={1} textAlign="start">
                        {group.label}
                      </Text>
                      <Accordion.ItemIndicator color="text.muted" />
                    </Accordion.ItemTrigger>
                    <Accordion.ItemContent>
                      <Accordion.ItemBody pt={0} pb={3}>
                        <Stack
                          as="nav"
                          aria-label={group.label}
                          gap={0}
                          align="flex-start"
                        >
                          {group.items}
                        </Stack>
                      </Accordion.ItemBody>
                    </Accordion.ItemContent>
                  </Accordion.Item>
                ))}
              </Accordion.Root>
            </Grid>

            <Stack
              gap={2}
              pt={{ base: 2, md: 1 }}
              borderTopWidth="1px"
              borderColor="border.default"
            >
              <HStack
                justify="space-between"
                flexWrap="wrap"
                gap={3}
                fontSize="sm"
                color="text.muted"
                pt={5}
              >
                <Text suppressHydrationWarning>{resolvedCopyright}</Text>
                <Text fontSize="xs" color="text.muted">
                  {registrationLine}
                </Text>
              </HStack>
            </Stack>
          </Stack>
        )}
      </PageContainer>
      {/* The full footer closes the page with the brand wave (FE-671). */}
      {variant === 'default' ? <BrandWave surface={surface} /> : null}
      <LanguageSwitcher open={languageOpen} onOpenChange={setLanguageOpen} />
    </Box>
  )
}

type FooterGroup = {
  key: string
  label: string
  items: ReactNode[]
}

const FooterButton = chakra('button')

/** A footer action styled like a footer link (Cookie settings). */
function FooterLinkButton({
  onClick,
  children,
  ...props
}: {
  onClick: () => void
  children: ReactNode
} & Pick<BoxProps, 'fontWeight' | 'color' | 'minH'>) {
  return (
    <FooterButton
      type="button"
      onClick={onClick}
      display="inline-flex"
      alignItems="center"
      minH={rowMinH}
      css={rowTouchCss}
      fontWeight={500}
      fontSize="sm"
      color="text.default"
      textAlign="start"
      cursor="pointer"
      borderRadius="sm"
      _hover={{ color: 'text.link' }}
      _focusVisible={sdlFocusRing}
      {...linkMotion}
      {...props}
    >
      {children}
    </FooterButton>
  )
}

function FooterColumn({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <Stack gap={3} as="nav" aria-label={label}>
      <ColumnLabel>{label}</ColumnLabel>
      <Stack
        gap={{ base: 0, md: 2.5 }}
        align="flex-start"
        // The 44px rows are the spacing under a finger.
        css={{ [`@media ${TOUCH_MQ}`]: { gap: 0 } }}
      >
        {children}
      </Stack>
    </Stack>
  )
}

function FooterLink({
  href,
  external = false,
  children,
}: {
  href: string
  external?: boolean
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      tone="muted"
      fontWeight={500}
      fontSize="sm"
      color="text.default"
      display="inline-flex"
      alignItems="center"
      minH={rowMinH}
      css={rowTouchCss}
      {...(external ? externalLinkProps : null)}
      {...linkMotion}
    >
      {children}
    </Link>
  )
}

function FooterLanguageButton({
  label,
  onOpen,
}: {
  label: string
  onOpen: () => void
}) {
  return (
    <chakra.button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      display="inline-flex"
      alignItems="center"
      gap={2}
      alignSelf="flex-start"
      minH="44px"
      px={3}
      borderRadius="full"
      borderWidth="1px"
      borderColor="border.strong"
      bg="bg.surface"
      fontSize="sm"
      fontWeight={500}
      color="text.default"
      cursor="pointer"
      _hover={{ bg: 'bg.subtle', borderColor: 'border.hover' }}
      _focusVisible={sdlFocusRing}
      {...linkMotion}
    >
      <LuGlobe size={16} aria-hidden />
      {label}
    </chakra.button>
  )
}
