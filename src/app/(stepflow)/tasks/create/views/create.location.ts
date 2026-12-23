import { addressPart } from './create.address'
import type { CreateTaskViewConfig } from './types'

/**
 * The pin and the approximate area workers see, then the exact address only
 * the accepted worker gets: one screen, one Continue.
 */
export const createLocation: CreateTaskViewConfig = {
  layout: 'step',
  step: 'location',
  map: 'full',
  sections: ['location', addressPart.section],
  fields: [
    'mapPlaceName',
    'locationLat',
    'locationLng',
    'acceptedProhibitedUse',
    ...addressPart.fields,
  ],
  primary: 'continue',
}
