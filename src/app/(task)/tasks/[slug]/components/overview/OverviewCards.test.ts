import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { TASK_DETAIL_VIEWS } from '../../views'

const dir = dirname(fileURLToPath(import.meta.url))

describe('OverviewCards layout', () => {
  it('leads with the Task summary, then the phone section cards and quotes', () => {
    const src = readFileSync(join(dir, 'OverviewCards.tsx'), 'utf8')
    const order = [
      '{quotesLead ? quotes : null}',
      '<TaskSummary />',
      '<TaskAnalyticsTrigger />',
      '<TaskActivityTrigger />',
      '{quotesLead ? null : quotes}',
    ].map((tag) => src.indexOf(tag))
    expect(order.every((at) => at >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(src).toContain('showTaskDetailQuotesSection(permissions)')
    expect(src.split('<QuotesPanel />')).toHaveLength(2)
    // FE-274: status, booking, budget, details and photos are one summary.
    for (const gone of [
      'BookingSection',
      'TaskPricingCard',
      'TaskDetailsCard',
      'PhotosCard',
      'hideOverviewCards',
    ]) {
      expect(src).not.toContain(gone)
    }
  })

  // FE-682: the owner came for the quotes; nobody else's page changes order.
  it("puts the quotes first on the owner's open task with a live quote, and there only", () => {
    const leading = Object.entries(TASK_DETAIL_VIEWS)
      .filter(([, config]) => config.lead === 'quotes')
      .map(([view]) => view)
    expect(leading).toEqual(['owner.open.quotes'])
  })

  it('keeps the pin clearance on the view', () => {
    const view = readFileSync(join(dir, '../layout/TaskDetailView.tsx'), 'utf8')
    expect(view).toContain('TASK_DETAIL_PIN_CLEARANCE')
    expect(view).toContain('TaskDetailTabs')
  })
})
