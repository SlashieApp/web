import { bottomPinCancel } from './bottomPin.cancel'
import { bottomPinInvoiceDisputed } from './bottomPin.invoiceDisputed'
import { bottomPinMarkPaid } from './bottomPin.markPaid'
import { bottomPinPayInvoice } from './bottomPin.payInvoice'
import { bottomPinQuoteInvitation } from './bottomPin.quoteInvitation'
import { bottomPinReschedule } from './bottomPin.reschedule'
import { bottomPinSendInvoice } from './bottomPin.sendInvoice'
import { inboxEmpty } from './inbox.empty'
import { inboxError } from './inbox.error'
import { inboxList } from './inbox.list'
import { inboxLoading } from './inbox.loading'
import { inboxNoMatches } from './inbox.noMatches'
import { pinBooking } from './pin.booking'
import { pinClosed } from './pin.closed'
import { pinMyQuote } from './pin.myQuote'
import { pinQuotes } from './pin.quotes'
import { pinStatus } from './pin.status'
import { threadBlocked } from './thread.blocked'
import { threadBookedByOther } from './thread.bookedByOther'
import { threadCompletedByOther } from './thread.completedByOther'
import { threadLoadError } from './thread.loadError'
import { threadLoading } from './thread.loading'
import { threadLocked } from './thread.locked'
import { threadNone } from './thread.none'
import { threadNotFound } from './thread.notFound'
import { threadOpen } from './thread.open'
import { threadOtherBookingEnded } from './thread.otherBookingEnded'
import { threadSuspended } from './thread.suspended'
import { threadSystem } from './thread.system'
import type {
  BottomPinViewConfig,
  BottomPinViewName,
  InboxViewConfig,
  InboxViewName,
  ThreadPinViewConfig,
  ThreadPinViewName,
  ThreadViewConfig,
  ThreadViewName,
} from './types'

export { getBottomPinView } from './getBottomPinView'
export { getInboxView } from './getInboxView'
export { type PendingPin, getPendingPin } from './getPendingPin'
export { getThreadPinView } from './getThreadPinView'
export { getThreadView, threadOtherBooking } from './getThreadView'
export type {
  BottomPinViewConfig,
  BottomPinViewInput,
  BottomPinViewName,
  InboxViewConfig,
  InboxViewInput,
  InboxViewName,
  ThreadComposerNotice,
  ThreadPinViewConfig,
  ThreadPinViewName,
  ThreadQuery,
  ThreadViewConfig,
  ThreadViewInput,
  ThreadViewName,
} from './types'

export const INBOX_VIEWS: Record<InboxViewName, InboxViewConfig> = {
  'inbox.loading': inboxLoading,
  'inbox.error': inboxError,
  'inbox.empty': inboxEmpty,
  'inbox.noMatches': inboxNoMatches,
  'inbox.list': inboxList,
}

export const THREAD_VIEWS: Record<ThreadViewName, ThreadViewConfig> = {
  'thread.none': threadNone,
  'thread.loading': threadLoading,
  'thread.loadError': threadLoadError,
  'thread.notFound': threadNotFound,
  'thread.system': threadSystem,
  'thread.open': threadOpen,
  'thread.locked': threadLocked,
  'thread.bookedByOther': threadBookedByOther,
  'thread.completedByOther': threadCompletedByOther,
  'thread.otherBookingEnded': threadOtherBookingEnded,
  'thread.blocked': threadBlocked,
  'thread.suspended': threadSuspended,
}

/** The top pin: information only. */
export const PIN_VIEWS: Record<ThreadPinViewName, ThreadPinViewConfig> = {
  'pin.quotes': pinQuotes,
  'pin.myQuote': pinMyQuote,
  'pin.booking': pinBooking,
  'pin.status': pinStatus,
  'pin.closed': pinClosed,
}

/** The bottom pin: what needs the viewer now, with its buttons. */
export const BOTTOM_PIN_VIEWS: Record<BottomPinViewName, BottomPinViewConfig> =
  {
    'bottomPin.reschedule': bottomPinReschedule,
    'bottomPin.cancel': bottomPinCancel,
    'bottomPin.sendInvoice': bottomPinSendInvoice,
    'bottomPin.markPaid': bottomPinMarkPaid,
    'bottomPin.invoiceDisputed': bottomPinInvoiceDisputed,
    'bottomPin.payInvoice': bottomPinPayInvoice,
    'bottomPin.quoteInvitation': bottomPinQuoteInvitation,
  }
