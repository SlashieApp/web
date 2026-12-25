import type { MyTasksViewConfig } from './types'

/** A search or category failed to load: the filters stay, so it can be changed. */
export const searchFailed: MyTasksViewConfig = {
  search: true,
  body: 'message',
  message: 'error',
  actions: ['retry'],
}
