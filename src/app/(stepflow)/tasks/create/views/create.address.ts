import type { CreateTaskStepPart } from './types'

/** The private exact address: the location step's second part, under the pin's. */
export const addressPart: CreateTaskStepPart = {
  section: 'address',
  fields: ['addressLine1', 'addressLine2', 'city', 'county', 'postcode'],
}
