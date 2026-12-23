import { describe, expect, it } from 'vitest'

import type { OrderItem } from '@/utils/orderHelpers'

import budgetBag from '@/app/(task)/helpers/taskBudget/i11n.json'
import paymentBag from '@/app/(task)/helpers/taskPayment/i11n.json'
import bag from '../i11n.json'
import type { TaskDetailPrimaryAction } from '../views'
import { buildTaskDetailMainCta } from './taskDetailMainCtaModel'
import type { TaskDetailRecord } from './taskDetailUtils'

const worker = {
  id: 'q1',
  status: 'ACCEPTED',
  worker: {
    id: 'worker-user',
    profile: { name: 'Jordan', contactNumber: '07700 900999' },
    worker: { id: 'worker-profile' },
  },
} as TaskDetailRecord['quotes'][number]

const task = {
  id: 'task-1',
  quotes: [worker],
  budget: { type: 'FIXED', paymentMethod: 'CASH', amount: 85, currency: 'GBP' },
  poster: {
    profile: { name: 'Ava', contactNumber: '07700 900123' },
    email: 'ava@example.com',
  },
} as unknown as TaskDetailRecord

const order = {
  id: 'order-1',
  quoteId: 'q1',
  agreedPrice: { amount: 85, currency: 'GBP' },
  bookedStart: '2026-10-18T09:00:00',
} as OrderItem

function cta(
  action: TaskDetailPrimaryAction | null,
  over: Partial<Parameters<typeof buildTaskDetailMainCta>[0]> = {},
) {
  return buildTaskDetailMainCta({
    action,
    task,
    order: null,
    myQuote: null,
    isOwner: false,
    viewerHasSubmittedReview: false,
    messageHref: '/messages',
    copy: bag.en,
    budgetCopy: budgetBag.en,
    paymentCopy: paymentBag.en,
    dateLocale: 'en-GB',
    ...over,
  })
}

describe('buildTaskDetailMainCta', () => {
  it('owner of a cancelled task gets Reopen task, which goes nowhere until confirmed', () => {
    const model = cta('reopen', { isOwner: true })
    expect(model).toEqual({
      action: 'reopen',
      presentation: 'button',
      buttonLabel: 'Reopen task',
    })
    expect(cta('reopen', { isOwner: true, copy: bag.zh_hk })?.buttonLabel).toBe(
      '重新開放任務',
    )
  })

  it('owner of an open task gets a Preview button', () => {
    expect(cta('preview', { isOwner: true })).toMatchObject({
      presentation: 'button',
      buttonLabel: 'Preview',
      href: '/tasks/task-1/preview',
    })
  })

  it('owner with Slashie Pro gets Find worker, to the list of workers (FE-603)', () => {
    expect(cta('findWorker', { isOwner: true })).toMatchObject({
      action: 'findWorker',
      presentation: 'button',
      buttonLabel: 'Find worker',
      href: '/tasks/task-1/find-worker',
    })
  })

  it('owner with quotes to choose from gets Compare quotes, which stays on the page (FE-682)', () => {
    const quotes = (statuses: string[]) =>
      ({
        ...task,
        quotes: statuses.map((status, at) => ({
          ...worker,
          id: `q${at}`,
          status,
        })),
      }) as TaskDetailRecord
    const compare = (statuses: string[], copy: typeof bag.en = bag.en) =>
      cta('compareQuotes', { isOwner: true, task: quotes(statuses), copy })
    expect(compare(['PENDING', 'PENDING'])).toEqual({
      action: 'compareQuotes',
      presentation: 'button',
      buttonLabel: 'Compare 2 quotes',
    })
    // Only the live ones count, as in the panel's heading.
    expect(compare(['PENDING', 'CLOSED', 'PENDING'])?.buttonLabel).toBe(
      'Compare 2 quotes',
    )
    // One quote is nothing to compare.
    expect(compare(['PENDING'])?.buttonLabel).toBe('View 1 quote')
    expect(compare(['PENDING', 'PENDING'], bag.zh_hk)?.buttonLabel).toBe(
      '比較 2 個報價',
    )
    expect(compare(['PENDING'], bag.zh_hk)?.buttonLabel).toBe('查看 1 個報價')
  })

  it('worker who can quote sees the budget beside Send quote', () => {
    expect(cta('sendQuote')).toMatchObject({
      presentation: 'quoted',
      buttonLabel: 'Send quote',
      href: '/tasks/task-1/quote',
      content: { eyebrow: 'Budget', value: '£85' },
    })
  })

  it('adds who asked to Send quote only for a worker who was asked (FE-507)', () => {
    expect(cta('sendQuote', { invitedBy: 'Ava' })?.content?.note).toBe(
      'Ava asked you to quote',
    )
    expect(cta('sendQuote', { invitedBy: '  ' })?.content?.note).toBe(
      'Customer asked you to quote',
    )
    expect(cta('sendQuote')?.content?.note).toBeUndefined()
    expect(cta('sendQuote', { invitedBy: null })?.content?.note).toBeUndefined()
    // The note belongs to Send quote alone.
    expect(
      cta('editQuote', { invitedBy: 'Ava' })?.content?.note,
    ).toBeUndefined()
  })

  it('signed-in customer is sent to worker setup with the earn line', () => {
    expect(cta('becomeWorker')).toMatchObject({
      buttonLabel: 'Become a worker',
      href: '/worker/setup?next=%2Ftasks%2Ftask-1',
      content: { eyebrow: 'You can earn' },
    })
    expect(
      cta('becomeWorker', { task: { ...task, budget: null } })?.content
        ?.eyebrow,
    ).toBe('Budget')
  })

  it('guest is sent to sign in, then back to the quote form', () => {
    expect(cta('signInToQuote')).toMatchObject({
      presentation: 'button',
      buttonLabel: 'Sign in to quote',
      href: `/login?next=${encodeURIComponent('/tasks/task-1/quote')}`,
    })
  })

  it('worker with a pending quote sees their price beside Edit quote', () => {
    expect(
      cta('editQuote', {
        myQuote: {
          price: { amount: 70, currency: 'GBP' },
        } as TaskDetailRecord['quotes'][number],
      }),
    ).toMatchObject({
      buttonLabel: 'Edit quote',
      href: '/tasks/task-1/quote',
      content: { eyebrow: 'Quote sent', meta: 'Your asking price' },
    })
  })

  it("booked worker sees the customer's contact details; Message opens the thread (FE-271)", () => {
    expect(
      cta('message', { order, messageHref: '/messages/thread-1' }),
    ).toMatchObject({
      buttonLabel: 'Message',
      href: '/messages/thread-1',
      content: {
        eyebrow: 'Your customer',
        value: 'Ava',
        meta: '07700 900123 · ava@example.com',
      },
    })
  })

  it("owner sees the booked worker's phone", () => {
    expect(cta('message', { order, isOwner: true })).toMatchObject({
      content: {
        eyebrow: 'Your worker',
        value: 'Jordan',
        meta: '07700 900999',
      },
    })
  })

  // FE-718: the same card as Send invoice, which takes its place at the start.
  it("on the day, the worker's button is I'm on my way, with what the job pays and who for", () => {
    expect(cta('onMyWay', { order })).toEqual({
      action: 'onMyWay',
      presentation: 'quoted',
      buttonLabel: "I'm on my way",
      dialog: 'onTheWay',
      content: { eyebrow: 'Agreed price', value: '£85', meta: 'Ava' },
    })
    expect(cta('onMyWay', { order, copy: bag.zh_hk })?.buttonLabel).toBe(
      '我正在途中',
    )
    expect(cta('onMyWay')).toBeNull()
  })

  // FE-641: the worker's invoice replaces the Done slide.
  const invoice = {
    amount: 110,
    currency: 'GBP',
    note: null,
    paymentMethods: [],
    number: 1,
    sentAt: '2026-10-18T12:00:00',
    paidAt: null,
    dispute: null,
  }
  const sentOrder = { ...order, invoice } as OrderItem
  const disputedOrder = {
    ...order,
    invoice: {
      ...invoice,
      dispute: { reason: 'Too high', at: '2026-10-18T13:00:00' },
    },
  } as OrderItem

  it('once the job time starts, the worker is asked to send their invoice at the agreed price', () => {
    expect(cta('sendInvoice', { order })).toEqual({
      action: 'sendInvoice',
      presentation: 'quoted',
      buttonLabel: 'Send invoice',
      dialog: 'sendInvoice',
      content: { eyebrow: 'Agreed price', value: '£85', meta: 'Ava' },
    })
    expect(cta('sendInvoice', { order, copy: bag.zh_hk })?.buttonLabel).toBe(
      '傳送發票',
    )
  })

  it('a sent invoice is marked paid, at its own total', () => {
    expect(cta('markPaid', { order: sentOrder })).toEqual({
      action: 'markPaid',
      presentation: 'quoted',
      buttonLabel: 'Mark as paid',
      dialog: 'markPaid',
      content: { eyebrow: 'Invoice sent', value: '£110', meta: 'Ava' },
    })
    // Nothing to mark paid before an invoice exists.
    expect(cta('markPaid', { order })).toBeNull()
  })

  it('a disputed invoice asks the worker for a corrected one', () => {
    expect(cta('sendInvoice', { order: disputedOrder })).toMatchObject({
      buttonLabel: 'Send corrected invoice',
      dialog: 'sendInvoice',
      content: { eyebrow: 'Invoice disputed', value: '£110' },
    })
  })

  it('the customer who disputed reviews, then goes to Messages: no receipt before it is paid', () => {
    expect(
      cta('review', { order: disputedOrder, isOwner: true }),
    ).toMatchObject({
      buttonLabel: 'Review',
      href: '/tasks/task-1/review?orderId=order-1',
      content: { eyebrow: 'Invoice disputed', value: 'Jordan' },
    })
    const after = cta('review', {
      order: disputedOrder,
      isOwner: true,
      viewerHasSubmittedReview: true,
      messageHref: '/messages/thread-1',
    })
    expect(after).toMatchObject({
      buttonLabel: 'Message',
      href: '/messages/thread-1',
    })
    expect(after?.receipt).toBeUndefined()
  })

  it('completed party reviews first, then gets the receipt without waiting', () => {
    const order = { ...sentOrder, status: 'COMPLETED' } as OrderItem
    expect(cta('review', { order, isOwner: true })).toMatchObject({
      buttonLabel: 'Review',
      href: '/tasks/task-1/review?orderId=order-1',
      content: { eyebrow: 'Completed', value: 'Jordan' },
    })
    expect(
      cta('review', { order, viewerHasSubmittedReview: true }),
    ).toMatchObject({
      buttonLabel: 'Get receipt',
      receipt: true,
      href: undefined,
      content: { value: '£85' },
    })
  })

  it('owner of a cancelled task or booking can post it again', () => {
    expect(cta('repost', { isOwner: true })).toMatchObject({
      presentation: 'button',
      buttonLabel: 'Repost this task',
      href: '/tasks/create?repost=task-1',
    })
  })

  it('worker who missed out is pointed to other tasks', () => {
    expect(cta('browseTasks')).toMatchObject({
      presentation: 'button',
      buttonLabel: 'Browse other tasks',
      href: '/search',
    })
  })

  it('has no button when the view has no primary action', () => {
    expect(cta(null)).toBeNull()
  })
})
