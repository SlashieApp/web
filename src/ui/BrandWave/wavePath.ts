export type WavePathOptions = {
  /** viewBox width. */
  width: number
  /** viewBox height; the shape is filled down to it. */
  height: number
  /** Whole sine periods across the width (whole numbers tile seamlessly). */
  periods: number
  /** Distance from the wave's middle line to its crest. */
  amplitude: number
  /** y of the wave's middle line. */
  baseline: number
  /** Phase in radians, to offset one band from the next. */
  phase?: number
  /** Straight segments per period; 32 is smooth at any width we draw. */
  segmentsPerPeriod?: number
}

const round = (n: number) => Math.round(n * 10) / 10

/**
 * A sine edge filled down to the bottom of the box, as an SVG path. With whole
 * `periods` the left and right ends meet at the same height, so a band twice
 * the frame wide can slide by half its width and loop without a seam.
 */
export function wavePath({
  width,
  height,
  periods,
  amplitude,
  baseline,
  phase = 0,
  segmentsPerPeriod = 32,
}: WavePathOptions): string {
  const segments = Math.max(1, Math.round(periods * segmentsPerPeriod))
  const points: string[] = []
  for (let i = 0; i <= segments; i++) {
    const x = (width * i) / segments
    const y =
      baseline +
      amplitude * Math.sin((2 * Math.PI * periods * i) / segments + phase)
    points.push(`${round(x)} ${round(y)}`)
  }
  return `M${points.join('L')}L${width} ${height}L0 ${height}Z`
}
