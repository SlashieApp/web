import { describe, expect, it } from 'vitest'

import { emptyTimeSlotDraft } from '@/ui/TimeSlotPicker/TimeSlotPicker'

import { type QuoteDraft, quoteDraftChanged } from './quoteDraft'

const EMPTY: QuoteDraft = { price: '', message: '', slots: [] }
const SATURDAY = { date: '2027-01-02', time: '09:00', durationMinutes: 120 }
const SENT: QuoteDraft = {
  price: '61.50',
  message: 'I can bring my own drill.',
  slots: [SATURDAY],
}

describe('leaving the quote form', () => {
  it('asks nothing when nothing was entered', () => {
    expect(quoteDraftChanged(EMPTY, EMPTY)).toBe(false)
    expect(
      quoteDraftChanged(EMPTY, {
        price: ' ',
        message: '\n',
        slots: [emptyTimeSlotDraft()],
      }),
    ).toBe(false)
  })

  it('asks once a price, a message or a time is there', () => {
    expect(quoteDraftChanged(EMPTY, { ...EMPTY, price: '85' })).toBe(true)
    expect(quoteDraftChanged(EMPTY, { ...EMPTY, price: '1.2.3' })).toBe(true)
    expect(quoteDraftChanged(EMPTY, { ...EMPTY, message: 'Hi' })).toBe(true)
    expect(
      quoteDraftChanged(EMPTY, {
        ...EMPTY,
        slots: [{ ...emptyTimeSlotDraft(), date: '2027-01-02' }],
      }),
    ).toBe(true)
  })

  it('an unchanged quote can be closed again', () => {
    expect(quoteDraftChanged(SENT, { ...SENT })).toBe(false)
    expect(quoteDraftChanged(SENT, { ...SENT, price: '61.5' })).toBe(false)
  })

  it('a changed quote asks', () => {
    expect(quoteDraftChanged(SENT, { ...SENT, price: '65' })).toBe(true)
    expect(quoteDraftChanged(SENT, { ...SENT, message: '' })).toBe(true)
    expect(quoteDraftChanged(SENT, { ...SENT, slots: [] })).toBe(true)
    expect(
      quoteDraftChanged(SENT, {
        ...SENT,
        slots: [{ ...SATURDAY, time: '10:00' }],
      }),
    ).toBe(true)
    expect(
      quoteDraftChanged(SENT, {
        ...SENT,
        slots: [SATURDAY, { ...SATURDAY, date: '2027-01-03' }],
      }),
    ).toBe(true)
  })
})
