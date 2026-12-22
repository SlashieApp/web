import {
  type BrowseReferenceLocation,
  URL_SEEDED_AREA_LABEL,
} from '../browseReferenceLocation'
import bag from './i11n.json'

export const taskMapBag = bag

/** The words drawn on the map or read out for it, in the reader's language. */
export type TaskMapCopy = (typeof bag)['en']

/** A place with no name found is labelled with its bare coordinates. */
const COORDINATE = /^-?\d+(\.\d+)?$/

/**
 * What the search centre's pin says (FE-675). "You" is only true for someone
 * who shared their location; anyone else reads the name of the area the map
 * is centred on: London until they choose, or the first part of the address.
 */
export function searchPinLabel(
  reference: Pick<BrowseReferenceLocation, 'label' | 'source'>,
  copy: Pick<TaskMapCopy, 'you' | 'thisArea' | 'defaultPlace'>,
): string {
  if (reference.source === 'geolocation') return copy.you
  if (reference.source === 'default') return copy.defaultPlace
  if (reference.label === URL_SEEDED_AREA_LABEL) return copy.thisArea
  const name = reference.label.split(',')[0]?.trim() ?? ''
  return !name || COORDINATE.test(name) ? copy.thisArea : name
}
