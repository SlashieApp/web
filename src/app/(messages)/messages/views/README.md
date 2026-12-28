# Messages views

`/messages` and `/messages/[threadId]`: the inbox, the open conversation, a
task thread's top pin under the header (the live quotes, or the booking card
once booked) and its sheet (FE-543, decided 2026-11-11): a bottom sheet that
rises from the foot of the conversation, over the composer, with the detail
and the actions of what was tapped (a quote, the booking, or what needs the
viewer). Thread screen v2 (FE-333, decided 2026-10-21). Product rules: wiki
`01-Product/Messages.md`.

Each view has one config file here; `index.ts` maps names to configs
(`INBOX_VIEWS`, `THREAD_VIEWS`, `PIN_VIEWS`, `BOTTOM_PIN_VIEWS`) and the
components only render them. Copy lives in `../i11n.json` (en + zh-HK); the
pins reuse task detail's pills, headlines, sub-lines and controls.

## Titles: `threadTitle(thread, copy)` (`../helpers/messagesThread.ts`)

The inbox row and the thread header use the same title, with the task name
under it (the header's opens the task).

| Who | Title | In the header |
|---|---|---|
| Anyone with one other person (`otherParty`) | Their name ("Deleted user" from the API for a deleted account) | Opens their profile (not for a deleted account), with their photo |
| The poster before a quote is accepted, task cancelled (`task.status` CANCELLED) | "Task cancelled" | Plain text |
| The poster before a quote is accepted, with live quotes | "{count} workers quoted" / "1 worker quoted" | Plain text |
| The poster before a quote is accepted, no live quotes | "Waiting for quotes" | Plain text |
| The Slashie thread | Its own title (Slashie), "Updates from Slashie" under it | Plain text |

A task cancelled before anyone was booked has no `attention`, so without its
status the poster's title would wrongly read "Waiting for quotes"; cancelled
wins over the quote count too.

The live-quote count is `thread.attention.count` when its kind is
COMPARE_QUOTES: the API sets it for the poster of an OPEN task with pending
quotes and no booking, with the number of pending quotes. Once a quote is
accepted the API sends `otherParty` (the booked worker), so the title
becomes their name.

## Inbox: `getInboxView({ query, threadCount, matchCount })`

`matchCount` is how many conversations the search text and filter leave
(below); `threadCount` is how many there are.

| View | When | Shows | Search and filter |
|---|---|---|---|
| `inbox.loading` | First load, nothing cached | Skeleton rows | Hidden |
| `inbox.error` | Threads query failed, nothing cached | Couldn't load your messages · Try again | Hidden |
| `inbox.empty` | No conversations | No messages yet | Hidden |
| `inbox.noMatches` | Conversations, but the search and filter leave none | No conversations match · Clear search and filter | Shown |
| `inbox.list` | Otherwise | Task threads and the Slashie thread, most recent first: title (above), task name, last item, time, unread count | Shown |

### Search and filter (FE-362, decided 2026-10-22)

A search box and a filter icon button sit under the Messages title, on phones
and in the desktop left pane. `me.threads` already returns every conversation,
so both work on the device, instantly, with no request. A conversation must
pass both. `filterThreads` (`../helpers/messagesInbox.ts`) does the matching.
With a search or a filter on, a screen reader hears how many conversations match
once the typing has stopped (`InboxResultStatus`), not when a new message
changes the list. A new message
lifts its conversation to its new place over the rows it passes; a search or a
filter shows its rows at once (`useReorderTravel`, `sameItems`).

**Search.** Every word typed must be found, in any order, in the other
person's name, the thread's title (the task's, or Slashie for the Slashie
thread) or the latest item's title or text (a message's text; a flash's title
and text). Both sides are folded the same way: NFKD, the combining marks
(U+0300 to U+036F) off, lower case, spaces collapsed. So "chloe" finds Chloé
and full-width letters find plain ones. No text, or only spaces, keeps
everything. The API's order is kept. Keep it the same as the Expo app's
search (FE-363).

**Filter.** The icon opens the `@ui` Drawer (a bottom sheet on phones, a side
drawer from `lg`) with one choice. Picking it applies it and closes the
drawer. While it isn't All, the icon has a dot and reads "Filter, 1 active".

| Choice | Keeps |
|---|---|
| All | Everything |
| Unread | `unreadCount > 0` |
| Needs you | `attention` is set, of any kind (quotes to compare too) |
| Posted by you | The task's `poster.id` is the signed-in user's id |
| Working on | The task's poster is someone else (also a task you quoted on that went to someone else: the thread stays) |
| Slashie updates | `kind: SYSTEM` |

A thread with no task (Slashie) is neither posted nor worked on, and neither
is a task the API sent no poster for. The thread fragment asks for
`task { poster { id } }` to tell them apart (the API cost of that is BE-104).

**State.** The text and the filter are React state, not the URL, in
`InboxSearchProvider` (`../context/`), mounted in `messages/layout.tsx`.
They can't live in the list: opening a conversation swaps the page, and the
list inside it remounts, which would clear them (the layout stays). Leaving
Messages resets them. The open conversation comes from the URL, so a search
that drops its row from the list doesn't close it on desktop.

## Conversation: `getThreadView({ threadId, query, thread, suspended, otherBooking })`

`query` comes from `threadQueryState` (`helpers/messagesThread.ts`): the API
answers FORBIDDEN (`extensions.code`, or nothing) for a conversation you're not in, which is
`notFound`, not a failed request.

| View | When | Shows | Composer area |
|---|---|---|---|
| `thread.none` | Desktop, nothing picked | Choose a conversation to read it | none |
| `thread.loading` | First load | Skeleton header and bubbles | none |
| `thread.loadError` | Network or server error | Couldn't load your messages · Try again · Back to messages | none |
| `thread.notFound` | Not your conversation, removed, or a bad id | This conversation isn't available · Back to messages | none |
| `thread.system` | Slashie announcements | Header, timeline, no pins (`pins: false`) | You can't reply here |
| `thread.open` | `canSend` | Header, top pin (the booking card once booked), timeline, and the sheet when something is tapped (`pins: true`) | One-line composer in a rounded box (`messageBoxField`, 44px, grows to 160px, or 88px in a short thread), the one text field in the app that is not underlined. Task threads have Ask AI above it (below) |
| `thread.blocked` | You blocked them | Same | Unblock them to send |
| `thread.suspended` | The task or booking is frozen by a suspension (task detail's `permissions.isFrozen`, BE-108) | Same | Messaging is paused while this account or task is suspended. |
| `thread.bookedByOther` | The viewer's quote is still PENDING while someone else is booked (task detail's `worker.bookedByOther`, BE-113) | Same | Booked by someone else. You can't message here. |
| `thread.completedByOther` | The same, once that booking is complete (`worker.completedByOther`) | Same | Task completed. You can't message here. |
| `thread.otherBookingEnded` | The viewer's quote is still PENDING after the booking was cancelled and the owner hasn't reopened the task (`worker.otherBookingEnded`, BE-116) | Same | Booking cancelled. You can't message here for now. |
| `thread.locked` | Before a quote is accepted | Same | You can message here once a quote is accepted |

Precedence: nothing picked, the query, Slashie threads, then why you can or
can't send: `canSend`, blocked, suspended, booked or completed by someone
else or its booking ended, then locked (a suspension never reads as "once a
quote is accepted", and neither does someone else's booking). A worker whose
task went to someone else, or whose booking ended and wasn't reopened, keeps
a PENDING quote (BE-113, BE-116) and nothing tells them, so the thread says
it quietly: no new item in the log, only the composer line, the quote card's
status (below) and the top pin (`pin.closed`: the pill and "Booked by
someone else", "Task completed" or "Booking cancelled", from task detail's
own view). If the owner reopens the task the view changes, and the line is
the usual one again. The API gives the
thread no reason for `canSend` being false, so `suspended` and
`otherBooking` come from the task's `TaskDetailProvider` (`ThreadComposerArea`
in `ThreadView.tsx`): the task's `suspension`, or the booking's
`counterpartySuspension`, and task detail's view (`threadOtherBooking`: `booked`, `completed` or `ended`). Task threads run inside the task's `TaskDetailProvider` (the
header menu and both pins share task detail's state). The timeline has
Today / Yesterday / date dividers, and a run of messages from one side within
five minutes shows one time (`timelineRows`). While the reader is at the
newest item it stays in view when the timeline changes height (the pins load,
a phone's keyboard opens, the message box grows). Scrolled up, the line at the
bottom edge stays there instead.

### Ask AI (FE-769, Slashie Pro)

A row above the message box, in `thread.open` on a task thread
(`ThreadAskAi`). Its panel answers questions about the conversation and
drafts a reply. The draft goes into the message box, never straight to the
other person; if it takes the place of typed text, a toast offers Undo. The
API reads the latest messages itself, so this page sends only the question.
Without Pro the button is locked with the Pro tag; while the API's
`WEB_ASK_AI` is off the row isn't there. It gives way to the conversation
while someone types in a short thread, and in a very tight one.

### On phones and in short windows (`../helpers/messagesFrame.ts`)

- Below lg each row of the inbox and the conversation clears the notch itself
  (`rowPx`), and the row at the foot clears the home bar (`lastRowPb`). From lg
  the panel sits in the page's gutters, which do it already.
- A conversation under 30rem tall (a phone held sideways, a keyboard open, a
  page zoomed in) has less space above and below the header, the pin and the
  message box (`SHORT_THREAD`), and the booked pin is one line: the status, the
  day and time, then "Needs you", cut at the end where there is no room (FE-753).
  No row is folded away and the buttons stay 44px.
  It asks the conversation's own height, because an iPhone's keyboard makes the
  conversation shorter but not the window.
- In a short window the whole inbox scrolls, title and search included, instead
  of the rows alone.

### Timeline items

| Item | Shows |
|---|---|
| Message | A bubble, mine on the right |
| `QUOTE_RECEIVED` (the worker's "quote sent") | A quote card in the Home "Compare quotes" language (FE-543): worker, live status, price, the message on one line. The whole card opens the quote in the sheet: proposed times, the whole message, and the poster's Accept (time picker + safety notice), the only answer there is, and only while the task is OPEN and not suspended: once someone is booked the other quotes stay PENDING but can't be accepted (BE-113); a suspended worker's quote shows "Account suspended" with Accept off (BE-108). The worker's own pending quote offers Withdraw quote there (also in the header menu) |
| `RESCHEDULE_REQUESTED`, `CANCELLATION_REQUESTED` | A line like the others; the newest one, while the other person's request still waits on the viewer, has "Open the request", which opens the booking in the sheet |
| `SYSTEM_ANNOUNCEMENT` (Slashie thread) | A card: picture, title, body |
| `QUOTE_INVITED` (FE-507) | A line like the others: the API words title and body for the viewer ("{customer} asked you to quote on this task." for the worker, "You asked {worker} to quote." for the customer). Its link (`flashAction`) is the task; no push change (it opens the thread) |
| Every other flash | One centred line: the flash's title (plus the quote's price on quote outcomes), time, then its body. No card, no buttons; `REVIEW_PROMPT` keeps its Leave a review link. The worker's `TASK_CANCELLED` and `TASK_REOPENED` (BE-108, title and body from the API) are lines too, without the price |

A quote's status reads Awaiting reply (PENDING), Accepted, Withdrawn,
Replaced by a newer quote, or a neutral Closed for any other status, so one
web doesn't know yet is never shown as raw text (`quoteFlashStatus`). The
worker's own PENDING quote card shows the task's status instead of Awaiting
reply when task detail's view is `worker.bookedByOther` ("Booked by someone
else"), `worker.completedByOther` ("Task completed") or
`worker.otherBookingEnded` ("Booking cancelled"): task detail's own words
(`quoteCardTaskStatus`). The owner's card, and a quote that isn't pending,
are unchanged. The
header menu offers Withdraw quote on any PENDING quote of the viewer's, even
once someone else is booked (BE-113), but not while the task is suspended.

## Top pin: `getThreadPinView(taskDetailView)`

The live quote(s) before a booking (information only: price, times,
status), the booking card once booked (it opens the sheet), then the last
status. Before a booking, what needs the viewer (an invitation to quote) is on
its item in the conversation (below), not here. The header's task name opens the
task. It reads task detail's
own named view and data (`sortedQuotes`, `myQuote`, `myOrder`). The person
is in the header, not here.

| Pin view | Task detail views | Shows |
|---|---|---|
| `pin.quotes` | `owner.open.quotes` | Open · "Live quotes · cheapest {price}", then up to three live (PENDING) quotes, cheapest first: worker, price, status; "+N more" after three |
| `pin.myQuote` | `worker.open.quoted` | "Your quote", price, its status (Awaiting reply), the times offered |
| `pin.booking` | `*.booked.*` | The booking card (FE-543, the Home "Hire and pay directly" language): the other person, the agreed price and the booked time, with a chevron; a "Needs you" line with what it is when something needs the viewer. The whole card opens the booking in the sheet |
| `pin.status` | `worker.open.closed` | The pill and headline |
| `pin.closed` | `*.completed`, `*.bookingCancelled`, `owner.cancelled`, `worker.bookedByOther`, `worker.completedByOther`, `worker.otherBookingEnded`, `visitor.*` | The status: pill and headline ("Booked by someone else", "Task completed", "Booking cancelled" for a worker whose quote is still pending) |

While the task loads a placeholder as tall as the pin holds its room, worked
out from the thread's row in the inbox (`getPendingPin`); there is none when
there will be no pin. The invoice card holds its room the same way. No pin for
`customer.open` and `guest.open` (they can't be in a task thread) or on Slashie threads.

No pin either while an open task has no quote and no booking
(`owner.open.noQuotes`, `worker.open.notQuoted`; Ryan 23 Nov, FE-608): there
is no time and no live status to show, so the conversation starts under the
header.

## "Asked to quote" in the conversation (FE-608, Ryan 23 Nov)

The `QUOTE_INVITED` item is a line with a card under it (`InvitationItem` in
`ThreadTimelineItem`, cards in `ThreadInvitationCards`):

| Who | Line | Card | Opens |
|---|---|---|---|
| The customer who asked | "Asked to quote · {time}" (no sentence: the card names the worker) | The worker (`ThreadItem.invitedWorker`, BE-151): photo, name, the Pro badge, rating or "No reviews yet" | Their profile; a deleted account has no link |
| The invited worker | "Asked to quote · {time}", then "{customer} asked you to quote on this task." | The task, drawn by the app's `TaskCard` as the home list draws it (time tag, Urgent, categories, title) | The task |

While the invitation still waits on the worker, an **Answer** button under the
card opens the sheet at the foot of the conversation with Send a quote and
Not for me, as a reschedule request's "Open the request" does. It goes once
they quote or say Not for me. An item the API answered before BE-151 names no
worker and stays a line with its sentence.

## What needs the viewer: `getBottomPinView({ attention, view })`

Since FE-543 (11 Nov 2026) there is no bar above the composer. What needs the
viewer is a "Needs you" line on the booking card (before a booking, a line
under the top pin's status), and a "Needs you" section at the top of the
sheet with task detail's own controls (`useThreadNeed`, `ThreadNeedsYou`).
The view names keep their `bottomPin.` prefix. The booking's sheet then has
Message {name} (closes the sheet and hands the composer focus), Reschedule
and Cancel booking (one-sided until 24 hours before the start, BE-125, behind
its warning; "Ask to cancel booking" once the booked time has started), the
invoice once there is one (`InvoiceFact`) and the invoice's buttons
(`InvoiceActions`: Send invoice, Mark as paid, Change invoice, Dispute
invoice). The sheet closes once an action goes through.

The one thing that needs the viewer now, with task detail's own controls. Shown only when the API's `thread.attention` and task
detail's view agree, so it hides as soon as the viewer answers (task detail
updates first) and never offers controls task detail wouldn't. COMPARE_QUOTES
needs nothing here (the quote cards handle it); nothing waiting means no
"Needs you"; Slashie threads have none. Tinted, labelled "Needs you", task
detail's headline first.

| Bottom pin view | `attention.kind` | Task detail views | Sub-line | Controls |
|---|---|---|---|---|
| `bottomPin.reschedule` | ANSWER_RESCHEDULE | `*.booked.rescheduleByThem` | no | Their times with Use this time, and Propose other times (`RequestFact`; no rejecting a reschedule since BE-125) |
| `bottomPin.cancel` | ANSWER_CANCEL | `*.booked.cancelByThem` | no | Accept cancellation, Keep booking (`RequestFact`) |
| `bottomPin.sendInvoice` | SEND_INVOICE | `worker.booked.ready` | yes | Send invoice (`InvoiceActions`, FE-641) |
| `bottomPin.markPaid` | MARK_INVOICE_PAID | `worker.booked.invoiceSent` | yes | Mark as paid, Change invoice |
| `bottomPin.invoiceDisputed` | INVOICE_DISPUTED | `worker.booked.invoiceDisputed` | yes | Send corrected invoice, Mark as paid |
| `bottomPin.payInvoice` | PAY_INVOICE | `owner.booked.invoiceSent` | yes | Dispute invoice. Slashie takes no payment, so there is no Pay button |
| `bottomPin.quoteInvitation` | QUOTE_INVITATION | `worker.open.notQuoted` | no | "{customer} asked you to quote" (`task.viewerQuoteInvitation.customerName`) with Send a quote (`/tasks/{id}/quote`) and Not for me (`dismissQuoteInvitation`, silent: no toast, the customer is not told; then the task and the inbox are read again, and the pin goes at once). Hidden once dismissed (FE-507) |

The retired asks (MARK_DONE, CONFIRM_DONE, ANSWER_FAILED, CONFLICT; BE-155)
show nothing. The newest "Invoice sent" line in the conversation carries the
booking's invoice as a card (`ThreadInvoice`: total, Sent / Disputed / Paid,
how to pay); it opens the booking's sheet. Earlier "Invoice sent" lines stay
lines, since a new invoice replaced theirs.

While frozen by a suspension the API sends no `attention`, so nothing reads
"Needs you", the header menu keeps only Report and Block
(`threadMenuActions({ frozen })`), and the invoice shows without its
buttons, as on task detail.

The sheet is the `@ui` Drawer placed in the conversation's column
(`container`): it rises from the column's foot, over the composer, on phones
and desktops alike, and scrolls when its content is taller than the column.

The API works out `attention` when it sends the thread, but task detail
polls and moves on (for example to `*.booked.ready` at the booked start)
with no new item, so `ThreadAttentionRefresh` refetches the threads whenever
task detail's view changes, not for the first view. That query rewrites the
same cached `Thread` the conversation reads.
