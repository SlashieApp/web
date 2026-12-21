'use client'

import {
  Box,
  type BoxProps,
  type SystemStyleObject,
  chakra,
} from '@chakra-ui/react'

import { wavePath } from './wavePath'

const BAND_W = 1200
const BAND_H = 400

/**
 * Back to front: slate, deep emerald, emerald, brand green, a thin glow.
 * Each band is two periods wide and drifts by one period, at its own speed
 * and direction, so the layers slide past each other without a seam.
 */
const BANDS = [
  { fill: 'wave.slate', baseline: 120, amplitude: 40, phase: 0, seconds: 38 },
  {
    fill: 'wave.deep',
    baseline: 190,
    amplitude: 46,
    phase: 1.4,
    seconds: 30,
    reverse: true,
  },
  {
    fill: 'wave.emerald',
    baseline: 255,
    amplitude: 38,
    phase: 2.6,
    seconds: 24,
  },
  {
    fill: 'wave.brand',
    baseline: 308,
    amplitude: 30,
    phase: 4,
    seconds: 20,
    reverse: true,
    opacity: 0.9,
  },
  {
    fill: 'wave.glow',
    baseline: 340,
    amplitude: 22,
    phase: 5.2,
    seconds: 16,
    opacity: 0.45,
  },
] as const

const BAND_PATHS = BANDS.map((band) =>
  wavePath({
    width: BAND_W,
    height: BAND_H,
    periods: 2,
    amplitude: band.amplitude,
    baseline: band.baseline,
    phase: band.phase,
  }),
)

/*
 * Each part carries its own styles on its own element, so a parent that
 * places the wave (`& [data-part=bandGroup]`, `& [data-part=bands]`) always
 * wins over them.
 */
const bandsCss: SystemStyleObject = {
  position: 'absolute',
  insetX: 0,
  top: 0,
  height: '100%',
  overflow: 'hidden',
  pointerEvents: 'none',
}

const glowCss: SystemStyleObject = {
  position: 'absolute',
  inset: 0,
  bgImage:
    'radial-gradient(70% 60% at 88% 0%, color-mix(in srgb, var(--chakra-colors-wave-brand) 20%, transparent), transparent 70%)',
}

const bandGroupCss: SystemStyleObject = {
  position: 'absolute',
  top: '-10%',
  bottom: '-30%',
  left: '-25%',
  right: '-25%',
  transformOrigin: 'center bottom',
}

const bandCss: SystemStyleObject = {
  position: 'absolute',
  left: 0,
  top: 0,
  width: '200%',
  height: '100%',
  animationName: 'brand-wave-flow',
  animationTimingFunction: 'linear',
  animationIterationCount: 'infinite',
  // Reduced motion: the bands hold still.
  _motionReduce: { animation: 'none' },
}

/**
 * The brand wave's layered green bands, drifting slowly. Decorative: hidden
 * from assistive tech, and still under reduced motion. It fills its nearest
 * positioned parent, which must be dark (`wave.ink`) and clip its overflow.
 * To place the bands, style `[data-part=bandGroup]` from the parent.
 */
export function BrandWaveBands() {
  return (
    <Box data-part="bands" aria-hidden css={bandsCss}>
      <Box data-part="glow" css={glowCss} />
      <Box data-part="bandGroup" css={bandGroupCss}>
        {BANDS.map((band, i) => (
          <chakra.svg
            key={band.fill}
            data-band=""
            aria-hidden="true"
            viewBox={`0 0 ${BAND_W} ${BAND_H}`}
            preserveAspectRatio="none"
            css={bandCss}
            style={{
              animationDuration: `${band.seconds}s`,
              animationDirection: 'reverse' in band ? 'reverse' : 'normal',
              opacity: 'opacity' in band ? band.opacity : 1,
            }}
          >
            <chakra.path d={BAND_PATHS[i]} fill={band.fill} />
          </chakra.svg>
        ))}
      </Box>
    </Box>
  )
}

const EDGE_W = 1200
const EDGE_H = 48

/** Two periods across the drawing. */
const EDGE_PATH = wavePath({
  width: EDGE_W,
  height: EDGE_H,
  periods: 2,
  amplitude: 16,
  baseline: 26,
  phase: 0,
})

/** The curved edge's drawn height. */
export const BRAND_WAVE_EDGE_PX = EDGE_H

const edgeCss: SystemStyleObject = {
  display: 'block',
  height: `${EDGE_H}px`,
}

/**
 * The brand wave's curved edge: one wave line, filled below it with the
 * current text colour. It joins a surface to the dark wave: give it the
 * surface's colour and lay it over the wave's rim. Drawn twice the frame
 * wide (`width: 200%`), one period spans the frame.
 */
export function BrandWaveEdge() {
  return (
    <chakra.svg
      data-part="edge"
      aria-hidden="true"
      viewBox={`0 0 ${EDGE_W} ${EDGE_H}`}
      preserveAspectRatio="none"
      css={edgeCss}
    >
      <path d={EDGE_PATH} fill="currentColor" />
    </chakra.svg>
  )
}

export type BrandWaveProps = Omit<BoxProps, 'children'> & {
  /**
   * The colour of the surface above the band (a colour token). When set, the
   * band's top is a curve in that colour, so the surface flows into the wave.
   */
  surface?: BoxProps['color']
}

const BAND_HEIGHT = { base: '140px', lg: '200px' } as const

const waveCss: SystemStyleObject = {
  // A wide, short strip: the bands sit low and almost level, so the ink
  // shows at the top and the brand green closes the page.
  '& [data-part=bandGroup]': {
    top: '-12%',
    bottom: '-22%',
    left: '-10%',
    right: '-10%',
    transform: { base: 'rotate(-3deg)', lg: 'rotate(-1.5deg)' },
  },
  '& [data-part=edge]': {
    position: 'absolute',
    top: '-1px',
    left: 0,
    width: '200%',
    // Upside down: the surface's colour hangs from the top of the band.
    transform: 'translateX(-14%) scaleY(-1)',
  },
}

/**
 * The brand wave as a band: the ink surface with the drifting green bands,
 * the same wave as Log in and Sign up's header. Use it to close a page (the
 * footer) or to open a dark section. Decorative only: never put text on it.
 */
export function BrandWave({ surface, ...props }: BrandWaveProps) {
  return (
    <Box
      data-brand-wave=""
      aria-hidden
      position="relative"
      overflow="hidden"
      isolation="isolate"
      w="full"
      h={BAND_HEIGHT}
      bg="wave.ink"
      color={surface}
      css={waveCss}
      {...props}
    >
      <BrandWaveBands />
      {surface ? <BrandWaveEdge /> : null}
    </Box>
  )
}

/**
 * A wave header keeps this much clear under its title block: the two bright
 * bands and the curved edge live there, so white text above it only ever lies
 * on the ink and the dark bands, where it keeps AA contrast as they drift.
 */
export const BRAND_WAVE_HEADER_CLEAR = { base: '88px', lg: '104px' } as const

const headerCss: SystemStyleObject = {
  position: 'absolute',
  inset: 0,
  overflow: 'hidden',
  isolation: 'isolate',
  bg: 'wave.ink',
  pointerEvents: 'none',
  // The bands keep one size whatever the header's height: a strip along its
  // foot, rising a little to the right, the bright bands just over the edge.
  '& [data-part=bandGroup]': {
    top: 'auto',
    bottom: '-44px',
    height: '260px',
    left: '-10%',
    right: '-10%',
    transform: { base: 'rotate(-2.5deg)', lg: 'rotate(-1.5deg)' },
  },
  '& [data-part=edge]': {
    position: 'absolute',
    bottom: '-1px',
    left: 0,
    width: '200%',
    transform: 'translateX(-14%)',
  },
}

export type BrandWaveHeaderProps = {
  /** The colour of the page under the header (a colour token). */
  surface?: string
}

/**
 * The brand wave behind a page's title: the ink surface, the drifting bands
 * along its foot, and a curved edge into the page below. It fills its nearest
 * positioned parent and sits behind what that parent holds. The title on it
 * is white (`text.onBrand`), its supporting line `text.onBrandMuted`, and the
 * block ends `BRAND_WAVE_HEADER_CLEAR` above the header's foot.
 */
export function BrandWaveHeader({
  surface = 'bg.surface',
}: BrandWaveHeaderProps) {
  return (
    <Box data-brand-wave-header="" aria-hidden color={surface} css={headerCss}>
      <BrandWaveBands />
      <BrandWaveEdge />
    </Box>
  )
}
