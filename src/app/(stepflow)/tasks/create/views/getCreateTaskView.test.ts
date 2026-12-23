import { afterAll, describe, expect, it } from 'vitest'

import {
  CREATE_TASK_VIEWS,
  type CreateTaskViewInput,
  type CreateTaskViewName,
  getCreateTaskView,
} from '.'

const seen = new Set<CreateTaskViewName>()
const view = (input: Partial<CreateTaskViewInput> = {}) => {
  const result = getCreateTaskView({
    session: 'ready',
    step: 'location',
    ...input,
  })
  seen.add(result)
  return result
}

describe('getCreateTaskView', () => {
  it('sends a signed-out visitor to log in first', () => {
    expect(view({ session: 'guest' })).toBe('create.signIn')
  })

  it('shows the splash while the account loads', () => {
    expect(view({ session: 'loading' })).toBe('create.loading')
  })

  it('offers Try again when the account could not load', () => {
    expect(view({ session: 'error' })).toBe('create.loadError')
  })

  it('asks an unverified email to be verified before the first step', () => {
    expect(view({ session: 'unverified' })).toBe('create.verifyEmail')
    expect(CREATE_TASK_VIEWS['create.verifyEmail']).toEqual({
      layout: 'verifyEmail',
    })
  })

  it('starts on the map', () => {
    expect(view()).toBe('create.location')
  })

  it('asks what needs doing after the location, without the photos', () => {
    expect(view({ step: 'details' })).toBe('create.details')
    expect(CREATE_TASK_VIEWS['create.details']).toMatchObject({
      sections: ['basics'],
      fields: ['title', 'categories'],
    })
  })

  it('asks for an optional description with the photos', () => {
    expect(view({ step: 'photos' })).toBe('create.photos')
    expect(CREATE_TASK_VIEWS['create.photos']).toMatchObject({
      step: 'photos',
      sections: ['photos'],
      fields: ['description'],
      primary: 'continue',
    })
  })

  it('asks when the job is needed and for the budget on one screen', () => {
    expect(view({ step: 'timingBudget' })).toBe('create.timingBudget')
    expect(CREATE_TASK_VIEWS['create.timingBudget']).toMatchObject({
      sections: ['timing', 'budget'],
      fields: [
        'datetimeType',
        'preferredDate',
        'preferredTime',
        'budgetMajor',
        'budgetUnit',
        'budgetAnswered',
        'openBudget',
        'budgetCurrency',
        'paymentMethods',
      ],
      primary: 'continue',
    })
  })

  it('ends on a review of what workers will see, with Post task', () => {
    expect(view({ step: 'review' })).toBe('create.review')
  })

  it('checks the email once, before the flow, not at the review', () => {
    expect(CREATE_TASK_VIEWS['create.review']).toMatchObject({
      sections: ['summary'],
    })
  })

  it('asks for the pin and the exact address on one screen', () => {
    expect(CREATE_TASK_VIEWS['create.location']).toMatchObject({
      map: 'full',
      sections: ['location', 'address'],
      fields: [
        'mapPlaceName',
        'locationLat',
        'locationLng',
        'acceptedProhibitedUse',
        'addressLine1',
        'addressLine2',
        'city',
        'county',
        'postcode',
      ],
      primary: 'continue',
    })
  })

  it('shows the map to move only on the location step', () => {
    const steps = Object.values(CREATE_TASK_VIEWS).filter(
      (config) => config.layout === 'step',
    )
    expect(
      steps.filter((config) => config.map === 'full').map((c) => c.step),
    ).toEqual(['location'])
  })

  it('gives phones the whole screen for the form from the second step on', () => {
    const steps = Object.values(CREATE_TASK_VIEWS).filter(
      (config) => config.layout === 'step',
    )
    expect(
      steps.filter((config) => config.map === 'desktopBand').map((c) => c.step),
    ).toEqual(['details', 'photos', 'timingBudget', 'review'])
  })

  it('posts only from the review step', () => {
    const posting = Object.values(CREATE_TASK_VIEWS).filter(
      (config) => config.layout === 'step' && config.primary === 'post',
    )
    expect(posting).toEqual([CREATE_TASK_VIEWS['create.review']])
  })

  afterAll(() => {
    expect([...seen].sort()).toEqual(Object.keys(CREATE_TASK_VIEWS).sort())
  })
})
