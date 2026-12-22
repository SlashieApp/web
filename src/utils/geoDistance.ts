/** Haversine distance in miles between two WGS84 points. */
export function distanceMilesBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const R = 3958.8
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

/** GraphQL / JSON often returns coordinates as strings. */
export function parseGeoCoord(value: unknown): number | null {
  if (value == null) return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = Number.parseFloat(value.trim())
    return Number.isFinite(n) ? n : null
  }
  return null
}

/**
 * How far away a worker is, in the reader's words: "Nearby" under a tenth of a
 * mile, "1 mile away", else the miles to one decimal place.
 */
export function workerMilesAwayLabel(
  miles: number,
  copy: { nearby: string; distanceOne: string; distance: string },
): string {
  if (!Number.isFinite(miles) || miles < 0.1) return copy.nearby
  const rounded = Math.round(miles * 10) / 10
  if (rounded === 1) return copy.distanceOne
  return copy.distance.replace(
    '{miles}',
    Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1),
  )
}

/** Under this many miles a place is just "nearby". */
const NEARBY_MILES = 0.05

/**
 * A distance in the reader's words: `nearby`, else `text` with `{miles}`
 * filled in ("2.1 miles away"), to a tenth of a mile below ten.
 */
export function formatMilesLabel(
  miles: number | null,
  copy: { nearby: string; text: string },
): string | undefined {
  if (miles == null || !Number.isFinite(miles)) return undefined
  if (miles < NEARBY_MILES) return copy.nearby
  return copy.text.replace(
    '{miles}',
    miles < 10 ? miles.toFixed(1) : String(Math.round(miles)),
  )
}
