import { describe, expect, it } from 'vitest'

import { createTaskStep } from '../views'
import {
  createTaskFirstErroredStep,
  createTaskIsStepUnlocked,
  createTaskNextStep,
  createTaskPreviousStep,
  createTaskProgress,
  createTaskStepDirection,
} from './createTaskSteps'

describe('create task steps', () => {
  it('goes location, task, details, timing and budget, then review', () => {
    expect(createTaskNextStep('location')).toBe('details')
    expect(createTaskNextStep('details')).toBe('photos')
    expect(createTaskNextStep('photos')).toBe('timingBudget')
    expect(createTaskNextStep('timingBudget')).toBe('review')
    expect(createTaskNextStep('review')).toBeNull()
  })

  it('goes back one step at a time, and nowhere from the map', () => {
    expect(createTaskPreviousStep('review')).toBe('timingBudget')
    expect(createTaskPreviousStep('timingBudget')).toBe('photos')
    expect(createTaskPreviousStep('photos')).toBe('details')
    expect(createTaskPreviousStep('details')).toBe('location')
    expect(createTaskPreviousStep('location')).toBeNull()
  })

  it('counts progress through the five steps', () => {
    for (const [index, step] of (
      ['location', 'details', 'photos', 'timingBudget', 'review'] as const
    ).entries()) {
      expect(createTaskProgress(step)).toEqual({
        index: index + 1,
        total: 5,
        percent: (index + 1) * 20,
      })
    }
  })

  it('sends a missing field back to the step that asks for it', () => {
    expect(createTaskFirstErroredStep(['mapPlaceName'])).toBe('location')
    expect(createTaskFirstErroredStep(['locationLat', 'locationLng'])).toBe(
      'location',
    )
    expect(createTaskFirstErroredStep(['addressLine1'])).toBe('location')
    expect(createTaskFirstErroredStep(['budgetMajor', 'title'])).toBe('details')
    expect(createTaskFirstErroredStep(['preferredDate'])).toBe('timingBudget')
    expect(createTaskFirstErroredStep(['budgetMajor'])).toBe('timingBudget')
    expect(createTaskFirstErroredStep(['acceptedProhibitedUse'])).toBe(
      'location',
    )
    expect(createTaskFirstErroredStep([])).toBeNull()
  })

  it('goes to the earliest of several steps with a problem', () => {
    expect(createTaskFirstErroredStep(['title', 'addressLine1'])).toBe(
      'location',
    )
    expect(createTaskFirstErroredStep(['paymentMethods', 'description'])).toBe(
      'photos',
    )
  })

  it('keeps the description on the details step, and photos are not a field', () => {
    expect(createTaskStep('photos').fields).toEqual(['description'])
    expect(createTaskFirstErroredStep(['description'])).toBe('photos')
    expect(createTaskFirstErroredStep(['photos'])).toBeNull()
  })

  it('opens a step once every step before it is done', () => {
    const done = new Set(['location', 'details'] as const)
    expect(createTaskIsStepUnlocked('photos', 'details', done)).toBe(true)
    expect(createTaskIsStepUnlocked('timingBudget', 'details', done)).toBe(
      false,
    )
    expect(createTaskIsStepUnlocked('location', 'photos', done)).toBe(true)
  })

  it('opens timing and budget once the photos step is passed, with or without photos', () => {
    const done = new Set(['location', 'details'] as const)
    expect(createTaskIsStepUnlocked('timingBudget', 'photos', done)).toBe(false)
    expect(
      createTaskIsStepUnlocked(
        'timingBudget',
        'photos',
        new Set([...done, 'photos'] as const),
      ),
    ).toBe(true)
  })

  it('opens the task step once the pin and the address are set', () => {
    expect(
      createTaskIsStepUnlocked('details', 'location', new Set(['location'])),
    ).toBe(true)
    expect(createTaskIsStepUnlocked('details', 'location', new Set())).toBe(
      false,
    )
  })

  it('says which way a step change travels, for the side the next step slides in from', () => {
    expect(createTaskStepDirection('details', 'photos')).toBe('forward')
    expect(createTaskStepDirection('photos', 'details')).toBe('back')
    // A summary row jumps back several steps; a failed Post to the first one with a problem.
    expect(createTaskStepDirection('review', 'details')).toBe('back')
    expect(createTaskStepDirection('location', 'review')).toBe('forward')
    // Staying put moves nothing.
    expect(createTaskStepDirection('timingBudget', 'timingBudget')).toBeNull()
  })
})
