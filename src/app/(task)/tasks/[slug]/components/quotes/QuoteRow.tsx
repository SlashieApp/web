'use client'

import { Box, HStack, Image, Stack, Text } from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { LuMessageCircle } from 'react-icons/lu'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlMotion, touchTargetCss } from '@/theme/styles'
import { Avatar, Badge, Button, IconButton, Link, VerifiedTick } from '@ui'

import bag from '../../i11n.json'

/**
 * `closed`: the quote is over without being accepted, whatever the reason.
 * One neutral label, so a status this build doesn't know never shows as text.
 */
export type QuoteRowStatus = 'accepted' | 'closed'

export type QuoteRowProps = {
  name: string
  /**
   * Another worker's quote seen by anyone but the owner (FE-370): a plain
   * placeholder avatar, and never a photo, profile link or verified mark.
   */
  anonymous?: boolean
  /** Initials for the avatar when there is no photo. */
  avatarLabel?: string
  avatarUrl?: string | null
  workerProfileHref?: string
  /** The quoted amount. Every quote has one; nothing shows if it's missing. */
  priceLabel?: string | null
  message?: string | null
  availabilityLabel?: string | null
  respondedLabel?: string | null
  showVerified?: boolean
  /**
   * The worker's title (BE-130, Unlimited), e.g. "Plumber": a pill after the
   * name. Nothing without one, and never on another worker's quote.
   */
  workerTitle?: string | null
  status?: QuoteRowStatus | null
  /**
   * The worker's account is suspended (BE-108): an "Account suspended" pill,
   * and Accept stays off (the API refuses it).
   */
  accountSuspended?: boolean
  isBestMatch?: boolean
  onAccept?: () => void
  acceptLoading?: boolean
  messageHref?: string
}

/**
 * The worker's name, as Home's quote cards set it: 15/20, 500, a touch tight.
 * A long one takes a second line, then an ellipsis.
 */
const QUOTE_NAME = {
  fontSize: '15px',
  lineHeight: '20px',
  fontWeight: 500,
  letterSpacing: '-0.01em',
  color: 'text.default',
  lineClamp: 2,
  overflowWrap: 'anywhere',
} as const

/**
 * In a card narrower than this the price goes on its own line, under the name
 * and the times. Beside a price of five figures (72px, "£11,999") there is no
 * room left for one whole time (148px, "Wed 30 Dec, 14:00–18:00").
 */
const PRICE_BELOW = '@container (width < 20rem)'

/**
 * In a card narrower than this (the card on a page 480 wide) the message starts
 * at the card's edge, not under the name, so its two lines say more.
 */
const MESSAGE_FULL = '@container (width < 25.5rem)'

/** Where the name starts: the 40px avatar and the 12px beside it. */
const NAME_START = '52px'

const STATUS_VARIANT = {
  accepted: 'success',
  closed: 'neutral',
} as const

/**
 * One quote as a card (FE-258; Home's look, FE-524): avatar, name and times on
 * the left, price on the right, the message under it, and the owner's Accept
 * last. The card is drawn like Home's Compare quotes demo: white, a hairline,
 * 12px corners, the rest elevation, 12px in; the list sits in a grey panel.
 * It asks its own width, not the window's (FE-737): the panel takes some of it.
 */
export function QuoteRow({
  name,
  anonymous = false,
  avatarLabel = '',
  avatarUrl,
  workerProfileHref,
  priceLabel,
  message,
  availabilityLabel,
  respondedLabel,
  showVerified = false,
  workerTitle = null,
  status,
  accountSuspended = false,
  isBestMatch = false,
  onAccept,
  acceptLoading = false,
  messageHref,
}: QuoteRowProps) {
  const { quotes: q } = useI11n(bag)
  const card = q.card
  const statusLabel = status
    ? { accepted: card.accepted, closed: card.closed }[status]
    : null
  // Each time, and the "Responded" note, stays whole (FE-623): the spaces
  // inside one are non-breaking, so the line breaks between them, never
  // inside one, and a narrow card does not leave "ago" alone on a line.
  const meta = [availabilityLabel, respondedLabel]
    .filter(Boolean)
    .join(' · ')
    .split(' · ')
    .map((part) => part.replaceAll(' ', '\u00A0'))
    .join(' · ')
  // Never who sent another worker's quote, whatever is passed in.
  const profileHref = anonymous ? undefined : workerProfileHref
  const verified = !anonymous && showVerified
  const title = anonymous ? null : workerTitle
  const avatar = anonymous ? (
    <Avatar name={name} size="lg" fallback="icon" />
  ) : (
    <QuoteAvatar
      name={name}
      avatarLabel={avatarLabel}
      avatarUrl={avatarUrl}
      size="40px"
    />
  )
  const off = acceptLoading || accountSuspended

  return (
    <Box w="full" containerType="inline-size">
      <Stack
        data-quote-card=""
        gap={2}
        p={3}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.default"
        borderRadius="lg"
      >
        <HStack align="flex-start" gap={3}>
          {profileHref ? (
            <Link
              href={profileHref}
              aria-label={formatMessage(card.viewProfileFor, { name })}
              position="relative"
              flexShrink={0}
              borderRadius="full"
              _hover={{ textDecoration: 'none' }}
              css={touchTargetCss}
            >
              {avatar}
            </Link>
          ) : (
            avatar
          )}
          <HStack
            align="flex-start"
            gap={3}
            flex={1}
            minW={0}
            css={{
              [PRICE_BELOW]: {
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: 1,
              },
            }}
          >
            <Stack gap={0.5} flex={1} minW={0}>
              <HStack gap={1.5} flexWrap="wrap" align="center">
                {profileHref ? (
                  <Link href={profileHref} {...QUOTE_NAME}>
                    {name}
                  </Link>
                ) : (
                  <Text {...QUOTE_NAME}>{name}</Text>
                )}
                {verified ? <VerifiedTick label={card.verified} /> : null}
                {title ? (
                  <Badge
                    variant="neutral"
                    size="sm"
                    shape="pill"
                    data-worker-title=""
                  >
                    {title}
                  </Badge>
                ) : null}
                <BestMatchBadge show={isBestMatch} label={card.bestMatch} />
                {statusLabel && status ? (
                  <Badge
                    variant={STATUS_VARIANT[status]}
                    size="sm"
                    shape="pill"
                  >
                    {statusLabel}
                  </Badge>
                ) : null}
                {accountSuspended ? (
                  <Badge variant="danger" size="sm" shape="pill">
                    {card.accountSuspended}
                  </Badge>
                ) : null}
              </HStack>
              {meta ? (
                <Text fontSize="xs" color="text.muted">
                  {meta}
                </Text>
              ) : null}
            </Stack>
            {priceLabel ? (
              <Text
                flexShrink={0}
                fontSize="18px"
                lineHeight="24px"
                color="text.default"
                {...sdlFigure}
              >
                {priceLabel}
              </Text>
            ) : null}
          </HStack>
        </HStack>
        {message ? (
          <Text
            fontSize="sm"
            color="text.muted"
            lineHeight="tall"
            lineClamp={2}
            pl={NAME_START}
            css={{ [MESSAGE_FULL]: { paddingLeft: 0 } }}
          >
            {message}
          </Text>
        ) : null}
        {onAccept || messageHref ? (
          <HStack gap={2} justify="flex-end">
            {messageHref ? (
              <IconButton asChild aria-label={card.message} variant="ghost">
                <Link href={messageHref}>
                  <LuMessageCircle size={18} aria-hidden />
                </Link>
              </IconButton>
            ) : null}
            {onAccept ? (
              // One green thing per screen (Ryan 22 Nov): a row's Accept is
              // outlined; only the best match's is green, beside the page's
              // own main action.
              <Button
                variant={isBestMatch ? 'primary' : 'secondary'}
                data-accept={isBestMatch ? 'best' : 'row'}
                loading={acceptLoading}
                disabled={off}
                onClick={onAccept}
              >
                {card.accept}
              </Button>
            ) : null}
          </HStack>
        ) : null}
      </Stack>
    </Box>
  )
}

const BEST_MATCH_FADE_MS = Number.parseInt(sdlMotion.duration.base, 10)

/**
 * "Best match" fades in and out (FE-628): a new sort no longer makes it
 * vanish in one frame. It stays mounted for its 150ms fade-out, then goes,
 * so it holds no space once it has gone, and fades in when it comes back.
 * Reduced motion: it switches at once.
 */
function BestMatchBadge({ show, label }: { show: boolean; label: string }) {
  const [mounted, setMounted] = useState(show)
  // A badge that is there when the card first shows does not fade in: only
  // one that comes back after a sort does.
  const returning = useRef(false)
  if (show && !mounted) {
    returning.current = true
    setMounted(true)
  }
  useEffect(() => {
    if (show || !mounted) return
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (reduced) {
      setMounted(false)
      return
    }
    const timer = setTimeout(() => setMounted(false), BEST_MATCH_FADE_MS)
    return () => clearTimeout(timer)
  }, [show, mounted])

  if (!mounted) return null
  return (
    <Badge
      variant="success"
      size="sm"
      shape="pill"
      data-best-match={show ? 'in' : 'out'}
      aria-hidden={show ? undefined : true}
      css={{
        opacity: show ? 1 : 0,
        transition: `opacity ${sdlMotion.duration.base} ${sdlMotion.easing.standard}`,
        // `step-in-fade` is the theme's plain fade-in.
        animation: returning.current
          ? `step-in-fade ${sdlMotion.duration.base} ${sdlMotion.easing.standard}`
          : undefined,
        '@media (prefers-reduced-motion: reduce)': {
          transition: 'none',
          animation: 'none',
        },
      }}
    >
      {label}
    </Badge>
  )
}

/**
 * Photo, or initials on the neutral disc when there is none: the same disc as
 * `ui/Avatar` everywhere else (Ryan, 30 Nov; FE-623). It was a name-seeded
 * colour gradient, the only coloured avatar in the product.
 */
export function QuoteAvatar({
  name,
  avatarLabel,
  avatarUrl,
  size = '48px',
}: {
  name: string
  avatarLabel: string
  avatarUrl?: string | null
  size?: string
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const { quotes: q } = useI11n(bag)
  const showImage = Boolean(avatarUrl?.trim()) && !imageFailed

  return (
    <Box
      flexShrink={0}
      boxSize={size}
      borderRadius="full"
      bg="bg.subtle"
      display="flex"
      alignItems="center"
      justifyContent="center"
      color="text.muted"
      fontWeight={500}
      fontSize="sm"
      letterSpacing="0.02em"
      overflow="hidden"
    >
      {showImage && avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={formatMessage(q.card.avatarAlt, { name })}
          w="full"
          h="full"
          objectFit="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        avatarLabel.slice(0, 2).toUpperCase()
      )}
    </Box>
  )
}
