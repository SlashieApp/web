import type { CreateTaskStepPart } from './types'

/**
 * "When do you need it?": flexible, before a date, or a date and time. The
 * first half of the timing and budget step.
 */
export const timingPart: CreateTaskStepPart = {
  section: 'timing',
  fields: ['datetimeType', 'preferredDate', 'preferredTime'],
}
