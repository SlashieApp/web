'use client'

import {
  Box,
  type BoxProps,
  Heading,
  type HeadingProps,
  Text,
  chakra,
} from '@chakra-ui/react'
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { LuArrowLeft } from 'react-icons/lu'

import { fluid } from '@/theme/fluid'
import { PAGE_CONTAINER_MAX_W, PAGE_GUTTER_X } from '@/theme/pageContainer'
import { sdlFocusRing } from '@/theme/styles'

import { BRAND_WAVE_HEADER_CLEAR, BrandWaveHeader } from '../BrandWave'
import { IconButton } from '../IconButton/IconButton'
import { attachHeaderCollapse } from './attachHeaderCollapse'
import {
  BAR_H,
  BAR_TITLE_INSET,
  BAR_TITLE_PX,
  BAR_TITLE_TOP,
  BUTTON_BOX,
  GLYPH_PX,
  TITLE_GAP,
  TITLE_SIZES,
  type TitleSize,
  barTitleRight,
} from './headerCollapse'

type Length = string | number

/** A CSS length (a number is px), or one per breakpoint. */
type StickyTop =
  | Length
  | Partial<Record<'base' | 'sm' | 'md' | 'lg' | 'xl' | '2xl', Length>>

export type StickyHeaderProps = {
  /**
   * The page's title: the big h1 under the bar, and the bar's one-line copy
   * once it has collapsed. Leave it out for a bar with just Back.
   */
  title?: string
  /**
   * A small label above the big title (an eyebrow, not with `overMedia`). It is
   * part of the page, not the bar: it scrolls away, and the title collapses into
   * the bar once it has reached it (the collapse reads where the title rests, so
   * a title that rests lower starts later).
   */
  eyebrow?: ReactNode
  /** One line under the big title (not with `overMedia`). */
  description?: ReactNode
  /**
   * A row of links to the page's sections, under the title (Settings, FE-701;
   * not with `overMedia`). It is part of the page, so it scrolls away with the
   * title. On the wave it sits on the dark part, above the bright bands.
   */
  sections?: ReactNode
  /** Shows the back button, in the bar's left, when set. */
  onBack?: () => void
  /** Accessible label for the icon back button (it has no visible text). */
  backAriaLabel?: string
  /**
   * The page's own icon button for the bar's right (such as the task options).
   * It is a 44px box; spread `HEADER_ICON_BUTTON` (or `HEADER_OVERLAY_BUTTON`
   * over a map) onto it for its 24px glyph and look. It comes right after Back
   * in the tab and reading order.
   */
  option?: ReactNode
  /** The page's own background colour, which the bar is painted in. */
  background?: BoxProps['bg']
  /** Where the bar sticks: 0, or under a sticky site header. */
  stickyTop?: StickyTop
  /**
   * The header sits in the page container (R1, R2): the bar's row and the big
   * title are as wide as the container (80rem), centred, with its gutters, so
   * Back and the title start on the logo line. Leave it out only for a header
   * that is already inside a `PageContainer`.
   */
  contained?: boolean
  /**
   * A map or cover sits behind the bar (task details, a public profile): the
   * bar floats over it and is transparent until the title collapses into it,
   * then fades to `background`. Back and the option button are frosted round
   * chips, where a plain bar's are bordered circles. The page then draws its
   * own big title lower down, with `StickyHeaderTitle`.
   */
  overMedia?: boolean
  /**
   * `wave`: the header is the brand wave (FE-673). The big title and its
   * description are white on the ink surface, the drifting bands run along
   * its foot and a curved edge leads into the page. The bar is clear over it
   * and fades to the ink as the title collapses, so the stuck bar is dark
   * with a white title. Back and the option button are white circles. For a
   * page's key screens (Settings); not with `overMedia`.
   */
  tone?: 'wave'
  /**
   * The big title shows at most this many lines and ends with an ellipsis. A
   * title longer than that is a toggle (click, Enter or Space, with
   * `aria-expanded`) that shows all of it, and back. The h1 always holds the
   * whole title, and the copy moving into the bar follows what is shown.
   */
  titleMaxLines?: number
  /**
   * The big title's step of the SDL type scale: `xl` (28/34 on a phone growing
   * to 34/41, the default) or `lg` (24/30), which the task page uses. The bar
   * copy is 18 either way.
   */
  titleSize?: TitleSize
  /** The page. It scrolls under the bar, which sticks to the top of it. */
  children?: ReactNode
}

/**
 * The big title's look, for the h1 and for the copy that moves into the bar:
 * `heading-xl` (28/34 to 34/41, the app's PAGE_TITLE_LINE_HEIGHT), or
 * `heading-lg` (24/30) for the task page.
 */
function titleStyle(size: TitleSize, onWave = false) {
  const { px, line, tracking } = TITLE_SIZES[size]
  const phone = size === 'xl' ? TITLE_SIZES.xl.phone : undefined
  return {
    fontFamily: 'heading',
    fontSize: phone ? fluid(phone.px, px) : `${px}px`,
    fontWeight: 500,
    letterSpacing: tracking,
    lineHeight: phone ? fluid(phone.line, line) : `${line}px`,
    color: onWave ? 'text.onBrand' : 'text.default',
    overflowWrap: 'anywhere',
  } as const
}

/**
 * The bar's icon buttons are round 44px buttons holding a 24px glyph, their
 * outer edges on the content's. On a plain bar they are the library's
 * bordered circle (`variant="outline"`, FE-673). Chakra sizes an icon button's
 * svg itself, so the glyph has to be said in css. The bar gives this to its
 * own back button; a page spreads it onto the option button it passes.
 */
export const HEADER_ICON_BUTTON = {
  variant: 'outline',
  css: { '& svg': { width: `${GLYPH_PX}px`, height: `${GLYPH_PX}px` } },
} as const

/**
 * The same over a map or cover: the frosted white round chip task details
 * always had, for Back and the option button, with no border.
 */
export const HEADER_OVERLAY_BUTTON = {
  ...HEADER_ICON_BUTTON,
  variant: 'ghost',
  bg: 'whiteAlpha.700',
  _hover: { bg: 'whiteAlpha.900', color: 'text.default' },
} as const

const cssLength = (value: Length) =>
  typeof value === 'number' ? `${value}px` : value

/** `stickyTop` as CSS lengths, `extra` px further down. */
function topFor(stickyTop: StickyTop, extra = 0): BoxProps['top'] {
  const at = (value: Length) =>
    extra ? `calc(${cssLength(value)} + ${extra}px)` : cssLength(value)
  if (typeof stickyTop === 'string' || typeof stickyTop === 'number') {
    return at(stickyTop)
  }
  return Object.fromEntries(
    Object.entries(stickyTop).flatMap(([breakpoint, value]) =>
      value === undefined ? [] : [[breakpoint, at(value)]],
    ),
  ) as BoxProps['top']
}

/** What the header tells its big title about `titleMaxLines`. */
type TitleClamp = {
  maxLines?: number
  /** The big title's step of the type scale. */
  size: TitleSize
  /** The title rests on the wave header: it is white. */
  onWave?: boolean
  /** All of a clamped title shows. */
  expanded: boolean
  setExpanded: (expanded: boolean) => void
}

const TitleClampContext = createContext<TitleClamp>({
  size: 'xl',
  expanded: false,
  setExpanded: () => {},
})

/**
 * The page's one h1, in the big title's look (28 to 34px, 500). `StickyHeader`
 * draws it itself on an ordinary page; a page whose title rests lower (task
 * details, a public profile) renders it where it belongs, and the header
 * finds it there to collapse it into the bar. On its own it is a plain
 * heading.
 *
 * With the header's `titleMaxLines` the title is clamped to that many lines.
 * One that is longer is a button inside the heading (so it is still the one
 * h1, holding the whole title) that shows all of it and back; a short one is
 * plain text.
 *
 * `after` is a small thing that follows the title's last word on the same
 * line (the task page's status pill, Ryan 22 Nov): an inline-block, so it
 * moves to the next line whole when there is no room. Under a title long
 * enough to be clamped it takes the line below, where it stays in view.
 */
export function StickyHeaderTitle({
  children,
  after,
  ...rest
}: Omit<HeadingProps, 'as'> & { after?: ReactNode }) {
  const { maxLines, size, onWave, expanded, setExpanded } =
    useContext(TitleClampContext)
  const [overflows, setOverflows] = useState(false)
  // With something after it, the heading is named by its title alone.
  const textId = useId()
  // Whether the title needs more lines than it may show, as its width changes
  // or its font loads.
  const measure = useCallback(
    (node: HTMLElement | null) => {
      if (!node || !maxLines) return
      // With something after it, a title that fits is inline text, so the
      // thing can follow its last word: its lines are counted. (A clamped
      // title is a box, and its height says.)
      const inline = node.hasAttribute('data-sticky-header-title-text')
      const check = () => {
        if (!node.isConnected) return
        if (inline) {
          const lines = new Set(
            [...node.getClientRects()].map((line) => Math.round(line.top)),
          )
          setOverflows(lines.size > maxLines)
          return
        }
        const lineHeight =
          Number.parseFloat(getComputedStyle(node).lineHeight) ||
          TITLE_SIZES[size].line
        setOverflows(node.scrollHeight > lineHeight * maxLines + 1)
      }
      check()
      document.fonts?.ready.then(check)
      const observer = new ResizeObserver(check)
      // Inline text has no box of its own to watch: its heading has.
      observer.observe(
        inline ? (node.closest('[data-sticky-header-title]') ?? node) : node,
      )
      return () => observer.disconnect()
    },
    [maxLines, size],
  )

  // After the title's own text only: a skeleton has nothing to follow.
  const tail =
    after && typeof children === 'string' && children ? (
      <chakra.span
        data-sticky-header-title-after=""
        // An inline-block, but with no line box of its own: it is as tall as
        // what it holds, so a small pill never makes the title's line taller.
        display="inline-flex"
        verticalAlign="middle"
      >
        {after}
      </chakra.span>
    ) : null

  // Only a title's text is clamped; a skeleton stands in as it is.
  let content: ReactNode = tail ? (
    <chakra.span id={textId}>{children}</chakra.span>
  ) : (
    children
  )
  if (maxLines && typeof children === 'string') {
    const lineClamp = expanded ? undefined : maxLines
    // A new title is a new element (the key), so it is measured afresh.
    content = overflows ? (
      <chakra.button
        key={children}
        ref={measure}
        id={textId}
        type="button"
        data-sticky-header-title-toggle=""
        aria-expanded={expanded}
        display={lineClamp ? undefined : 'block'}
        lineClamp={lineClamp}
        w="full"
        m={0}
        p={0}
        border="0"
        bg="transparent"
        textAlign="left"
        cursor="pointer"
        font="inherit"
        color="inherit"
        letterSpacing="inherit"
        _focusVisible={sdlFocusRing}
        onClick={() => setExpanded(!expanded)}
      >
        {children}
      </chakra.button>
    ) : tail ? (
      // It fits: plain inline text, so what follows sits on its last line. Its
      // own key: what follows can come after the title, and the two are
      // measured differently.
      <chakra.span
        key={`${children} inline`}
        ref={measure}
        id={textId}
        data-sticky-header-title-text=""
      >
        {children}
      </chakra.span>
    ) : (
      <chakra.span
        key={children}
        ref={measure}
        display={lineClamp ? undefined : 'block'}
        lineClamp={lineClamp}
      >
        {children}
      </chakra.span>
    )
  }

  return (
    <Heading
      as="h1"
      data-sticky-header-title=""
      // What follows the title is not part of its name: "Fix a tap", not
      // "Fix a tap Open".
      aria-labelledby={tail ? textId : undefined}
      {...titleStyle(size, onWave)}
      {...rest}
    >
      {content}
      {/* A space, so it wraps like a word and has no indent on a new line. */}
      {tail ? <> {tail}</> : null}
    </Heading>
  )
}

/**
 * The bar's row in the page's column: the bar's own box is as wide as the
 * page, the row is as wide as its content (`position: relative` for what it
 * holds).
 */
function BarRow({
  maxW,
  px,
  main = false,
  children,
}: {
  maxW?: BoxProps['maxW']
  px?: BoxProps['px']
  /** The row the scroll listener measures. */
  main?: boolean
  children?: ReactNode
}) {
  return (
    <Box
      h="full"
      w="full"
      maxW={maxW}
      px={px}
      mx={px == null ? undefined : 'auto'}
    >
      <Box
        position="relative"
        h="full"
        data-sticky-header-row={main ? '' : undefined}
      >
        {children}
      </Box>
    </Box>
  )
}

/**
 * The page header (FE-458), one for every page: a bar one row (56px) tall that
 * sticks to the top of the page, and under it the big title, which collapses
 * into the bar as the page scrolls. It wraps the page, so that the column its
 * bar sticks in is as tall as the page, and so that the tab and reading order
 * follow the bar's row: Back, the option button, then the page (the big title
 * first).
 *
 * Open: Back alone in the bar, the big h1 under it, then the description.
 * Scrolled: the title shrinks to 18px and moves up beside Back (see
 * `headerCollapse.ts` for the numbers and `attachHeaderCollapse.ts` for how
 * the scroll drives it). The bar is the page's own colour with no rule or
 * shadow, Back shows at every width, and the bar's copy is hidden from screen
 * readers: the h1 is the only heading.
 */
export function StickyHeader({
  title,
  eyebrow,
  description,
  sections,
  onBack,
  backAriaLabel,
  option,
  background = 'bg.canvas',
  stickyTop = 0,
  contained = false,
  overMedia = false,
  tone,
  titleMaxLines,
  titleSize = 'xl',
  children,
}: StickyHeaderProps) {
  const onWave = tone === 'wave' && !overMedia
  // The bar lets what is behind it through until the title collapses into it.
  const barFades = overMedia || onWave
  const detachRef = useRef<(() => void) | null>(null)
  const frameRef = useCallback((node: HTMLDivElement | null) => {
    detachRef.current?.()
    detachRef.current = node ? attachHeaderCollapse(node) : null
  }, [])

  const hasTitle = title !== undefined
  const column = {
    maxW: contained ? PAGE_CONTAINER_MAX_W : undefined,
    px: contained ? PAGE_GUTTER_X : undefined,
  }
  const buttonTop = `${(BAR_H - BUTTON_BOX) / 2}px`

  // Which title is open: a different title starts clamped again.
  const [openTitle, setOpenTitle] = useState<string | null>(null)
  const expanded = hasTitle && openTitle === title
  const clamp = useMemo<TitleClamp>(
    () => ({
      maxLines: titleMaxLines,
      size: titleSize,
      onWave,
      expanded,
      setExpanded: (open) => setOpenTitle(open && hasTitle ? title : null),
    }),
    [titleMaxLines, titleSize, onWave, expanded, hasTitle, title],
  )

  return (
    <Box
      ref={frameRef}
      data-sticky-header=""
      data-over-media={overMedia ? '' : undefined}
      data-tone={onWave ? 'wave' : undefined}
      data-bar-fades={barFades ? '' : undefined}
      display="grid"
      gridTemplateColumns="minmax(0, 1fr)"
      w="full"
    >
      {/* Everything sits in one cell: the bar over the top of the page. */}
      <Box
        data-sticky-header-bar=""
        gridArea="1 / 1"
        alignSelf="start"
        position="sticky"
        top={topFor(stickyTop)}
        zIndex={10}
        h={`${BAR_H}px`}
        w="full"
        // Over a map the bar lets it through; its buttons take their own clicks.
        pointerEvents={overMedia ? 'none' : undefined}
      >
        <Box
          aria-hidden
          data-sticky-header-bar-bg=""
          position="absolute"
          top={0}
          bottom={0}
          left="50%"
          w="100vw"
          transform="translateX(-50%)"
          bg={onWave ? 'wave.ink' : background}
          opacity={barFades ? 0 : 1}
          pointerEvents={barFades ? 'none' : 'auto'}
        />
        <BarRow {...column} main>
          {onBack ? (
            <IconButton
              type="button"
              data-sticky-header-back=""
              aria-label={backAriaLabel ?? 'Back'}
              position="absolute"
              top={buttonTop}
              left={0}
              boxSize={`${BUTTON_BOX}px`}
              color="text.default"
              pointerEvents="auto"
              {...(overMedia ? HEADER_OVERLAY_BUTTON : HEADER_ICON_BUTTON)}
              onClick={onBack}
            >
              <LuArrowLeft />
            </IconButton>
          ) : null}
          {hasTitle ? (
            <Text
              aria-hidden
              data-sticky-header-bar-title=""
              position="absolute"
              top={`${BAR_TITLE_TOP}px`}
              left={`${BAR_TITLE_INSET}px`}
              right={`${barTitleRight(Boolean(option))}px`}
              fontFamily="heading"
              fontSize={`${BAR_TITLE_PX}px`}
              fontWeight={500}
              letterSpacing="-0.01em"
              lineHeight="24px"
              color={onWave ? 'text.onBrand' : 'text.default'}
              truncate
              opacity={0}
              pointerEvents="none"
            >
              {title}
            </Text>
          ) : null}
        </BarRow>
      </Box>

      {/* The option button sits on the bar's row, so it follows Back in the tab
          and reading order, ahead of the page. It is a layer of its own so
          that it stays above the page and the title moving into the bar. */}
      {option ? (
        <Box
          gridArea="1 / 1"
          alignSelf="start"
          position="sticky"
          top={topFor(stickyTop)}
          zIndex={13}
          h={`${BAR_H}px`}
          w="full"
          pointerEvents="none"
        >
          <BarRow {...column}>
            <Box
              position="absolute"
              top={buttonTop}
              right={0}
              boxSize={`${BUTTON_BOX}px`}
              display="flex"
              alignItems="center"
              justifyContent="center"
              pointerEvents="auto"
            >
              {option}
            </Box>
          </BarRow>
        </Box>
      ) : null}

      <Box gridArea="1 / 1" minW={0} pt={overMedia ? 0 : `${BAR_H}px`}>
        <TitleClampContext.Provider value={clamp}>
          {hasTitle && !overMedia ? (
            <Box
              position="relative"
              isolation={onWave ? 'isolate' : undefined}
              pt={`${TITLE_GAP}px`}
              pb={onWave ? BRAND_WAVE_HEADER_CLEAR : { base: 4, md: 6 }}
              mb={onWave ? { base: 4, md: 6 } : undefined}
              maxW={column.maxW}
              px={column.px}
              mx={column.px == null ? undefined : 'auto'}
            >
              {onWave ? (
                // The wave runs edge to edge and up behind the bar.
                <Box
                  aria-hidden
                  position="absolute"
                  top={`-${BAR_H}px`}
                  bottom={0}
                  left="50%"
                  w="100vw"
                  transform="translateX(-50%)"
                  zIndex={-1}
                >
                  <BrandWaveHeader
                    surface={
                      typeof background === 'string' ? background : 'bg.canvas'
                    }
                  />
                </Box>
              ) : null}
              {eyebrow ? <Box mb={2}>{eyebrow}</Box> : null}
              <StickyHeaderTitle>{title}</StickyHeaderTitle>
              {description ? (
                <Text
                  mt={2}
                  fontSize="sm"
                  color={onWave ? 'text.onBrandMuted' : 'text.muted'}
                  maxW="3xl"
                  // A link in the line is white and underlined on the wave.
                  css={
                    onWave
                      ? {
                          '& a': {
                            color: 'text.onBrand',
                            textDecoration: 'underline',
                          },
                        }
                      : undefined
                  }
                >
                  {description}
                </Text>
              ) : null}
              {sections ? <Box mt={4}>{sections}</Box> : null}
            </Box>
          ) : null}
          {children}
        </TitleClampContext.Provider>
      </Box>

      {/* The title once it has reached the bar: it sticks, so the scroll
          carries it up to the bar copy's place. Hidden until then. */}
      {hasTitle ? (
        <Box
          aria-hidden
          data-sticky-header-traveller=""
          gridArea="1 / 1"
          alignSelf="start"
          justifySelf="start"
          position="sticky"
          top={topFor(stickyTop, BAR_TITLE_TOP)}
          zIndex={12}
          maxW="full"
          opacity={0}
          pointerEvents="none"
          transformOrigin="0 0"
          // The same lines as the heading shows.
          lineClamp={expanded ? undefined : titleMaxLines}
          {...titleStyle(titleSize, onWave)}
        >
          {title}
        </Box>
      ) : null}
    </Box>
  )
}
