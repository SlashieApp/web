'use client'

import { Box, chakra } from '@chakra-ui/react'

import { wavePath } from '@/app/(auth)/helpers/authWave'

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

/** The header's layered green bands (decorative; hidden from assistive tech). */
export function AuthWaveBands() {
  return (
    <Box data-part="bands" aria-hidden>
      <Box data-part="glow" />
      <Box data-part="bandGroup">
        {BANDS.map((band, i) => (
          <chakra.svg
            key={band.fill}
            data-band=""
            aria-hidden="true"
            viewBox={`0 0 ${BAND_W} ${BAND_H}`}
            preserveAspectRatio="none"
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

/** Two periods; the crest sits at three quarters of the frame on Log in. */
const EDGE_PATH = wavePath({
  width: EDGE_W,
  height: EDGE_H,
  periods: 2,
  amplitude: 16,
  baseline: 26,
  phase: 0,
})

/**
 * The sheet's curved top: twice the frame wide, so sliding it by a quarter of
 * its width moves the crest across to the other side (Sign up).
 */
export function AuthWaveEdge() {
  return (
    <chakra.svg
      data-part="edge"
      aria-hidden="true"
      viewBox={`0 0 ${EDGE_W} ${EDGE_H}`}
      preserveAspectRatio="none"
    >
      <path d={EDGE_PATH} fill="currentColor" />
    </chakra.svg>
  )
}

/** The edge's drawn height, which the header bands reach down under. */
export const AUTH_WAVE_EDGE_PX = EDGE_H
