# Task detail views

Task detail shows one **Task summary** section. What it says depends on who
is looking and where the task and its booking stand. That decision is made in
one place, `getTaskDetailView(task, order, viewer, now)`, which returns one of
the names below. Each name has one config file in this folder: the status
badge (the summary's eyebrow), headline, sub-line, facts in order, the
booking actions it adds to Help & actions, and the primary action.
`index.ts` maps names to configs. `components/summary/TaskSummary.tsx` only
renders the config, and `TaskSummary.stories.tsx` has one story per view.

The facts are drawn as headed groups down a left line, a dot per group
(FE-638, Ryan 2 Dec 2026). `components/summary/summaryGroups.ts` sorts a
view's facts into them:

| Group (heading) | Facts |
|---|---|
| Location | location |
| Task | categories, description, photos |
| Posted by | postedBy |
| Your worker / Your customer | otherParty |
| When | preferredTime |
| Schedule | bookedTime |
| Budget | budget |
| Payment | payment |
| Your quote | myQuote |
| Agreed price | agreedPrice |
| Timeline | record |
| Reviews | reviews |

- A group sits where the view lists its first fact, so the order of a view's
  facts is the order of its groups. An open task reads Location, Task, Posted
  by, When, then the money group. A booking keeps the order its state lists.
- A group with nothing to show is left out (`summaryFactShown`).
- `request` is not a group: it stays under the headline, above the line. Nor
  is `progress` (below).
- The poster gets a pencil on Location, Task, When and Budget while the task
  can be edited (`permissions.canEditTask`). Each opens Edit task.

### How far a booking has got (FE-682, Ryan 22 Dec 2026)

Every booked view and both completed ones lead with `progress`
(`BookingProgressFact`): one large figure over the library's `StageBar`, the
same for both sides. `helpers/bookingProgress.ts` decides both; the app has the
same file.

| Stage | From | Large figure |
|---|---|---|
| Booked | the booking is made | the booked time, with the countdown when it is close |
| Job day, or On the way | the first minute of the booked day, or the worker saying they are on the way, until an invoice is sent | the booked time |
| Invoice sent | the worker sends their invoice | the invoice total, and when it was sent |
| Paid | the worker marks it paid | the invoice total, and when it was marked paid |

- The groups below do not repeat the figure: no Schedule group while the time
  leads (`bookedTime` is left out), and no total, date or badge in the Invoice
  group while the total leads.
- A pending request and a dispute do not move the bar: the headline speaks for
  the request, and a Disputed badge sits by the total.
- No bar on a cancelled booking, or on one completed before invoices (FE-641).
- "On the way" is what the second stage reads while the worker is
  (`Order.onTheWay`, FE-718), not a fifth one: a worker who never says it leaves
  nothing unfilled. The countdown is left out then; the line above says when
  they are due.
- When it moves on while the page is open, the next stage fills and the new
  figure fades in (200ms). Nothing moves on arrival or under reduced motion.

### The owner's quotes come first (FE-682, Ryan 22 Dec 2026)

`owner.open.quotes` has `lead: 'quotes'`: the Quotes section is right under the
title, headed by the live count ("2 quotes") with the sort on the same line, and
the summary under it is headed "Your task". Every other view keeps the summary
first.

Its main button is **Compare 2 quotes** ("View 1 quote" for one), for every
owner, from the first live quote until they book. It takes them to the quotes
and puts the focus on their heading (`goToTaskQuotes`). Pinned on phones, it
steps aside while the quotes cover the line a fifth of the way down the screen
(`useTaskQuotesInFront`), so it is never over their Accept buttons. What gave the
button up is a row in Help & actions meanwhile: Find worker (with Slashie Pro),
then Preview task (`displacedMainActions`, `menuActions`).

The summary is a card on web and flush on phones and tablets. The main
button sits outside it (top right on web, pinned on phones). Help & actions
is the desktop rail card and the title's menu on phones; the view's booking
actions come first, then the task-level ones (share, edit, repost, safety,
help, report, cancel task). Once the booked time has started, Cancel booking
reads "Ask to cancel booking": it is how a job that did not happen is closed
(FE-641), and the Messages thread menu says the same.

### The invoice (FE-641, API BE-155)

A booking is completed when its invoice is paid; Done, Failed and "conflict"
are retired (wiki: Invoices-and-Job-Completion).

- The worker sends it from the booked start (`Order.canSendInvoice`), may
  change it until it is paid, and marks it paid (`canMarkInvoicePaid`), which
  completes the booking. The customer may dispute it (`canDisputeInvoice`).
  The API decides all three; `invoiceActions` only orders the buttons.
- The `invoice` fact (`InvoiceFact`) draws it under the "Invoice" heading:
  total, when it was sent or paid, how to pay, the note, the dispute reason,
  its buttons, and the line "A payment request from {name}. Slashie does not
  take or hold payment. Not a VAT invoice." The buttons are outlined: the
  page's one green button is the main button, which does the first of them
  (FE-684). In Messages, where nothing else does, the first one is green. The
  total and its date lead the summary instead while there is a stage bar
  (`total={false}`); a cancelled booking and the Messages sheet keep them here.
- The dialogs (`InvoiceDialogs`) are mounted once by `TaskDetailProvider`
  (`InvoiceDialogHost`, `openInvoiceDialog`), so the main button, the summary
  and the Messages thread open the same one and a data refresh cannot close
  it.
- Reviews open when it is paid or disputed (`Order.reviewsOpenedAt`,
  `orderReviewsOpen`). The `reviews` fact shows only then, with Leave a review
  when the main button is something else.
- A cancel request made after the booked time waits for its answer
  (`cancelRequestLapses`); one made before it lapses at the booked time.

Copy lives in `../i11n.json` under `summary` (en + zh-HK). `{count}` counts
live (PENDING) quotes only. `{name}` is the other person on the booking.
No sub-line carries a date: nothing completes by itself.

| View | Who / when | Badge | Headline | Sub-line | Facts (in order) | Help & actions | Primary action |
|---|---|---|---|---|---|---|---|
| `loading` | Viewer-scoped task (and order) still loading. | (skeleton) | (skeleton) | (skeleton) | location, categories, description, photos, preferredTime, budget | - | none |
| `owner.open.noQuotes` | Owner, task OPEN, no pending quotes yet. | Open | Your task is live - reaching workers | Nearby workers can see your task. Share it to get quotes faster. | location, categories, description, photos, preferredTime, budget | - | Preview |
| `owner.open.quotes` | Owner, task OPEN, one or more pending (live) quotes. The quotes come first (FE-682). | Open | Your task | - | location, categories, description, photos, preferredTime, budget | - | Compare {count} quotes / View 1 quote (Preview while the task is suspended) |
| `owner.booked.beforeStart` | Owner, booking ACTIVE, before the booked start. | Awarded | Worker booked, or while the worker is on the way: {name} is on the way | Coordinate the job in Messages. When it is done, your worker sends you an invoice and you pay them directly. On the way: Due about {time}. (or: It may be more than 30 minutes.) When the work is done, {name} sends you an invoice and you pay them directly. | progress, otherParty, agreedPrice, description, photos | Reschedule, Cancel booking | Message |
| `owner.booked.ready` | Owner, booking ACTIVE (or still stored in the retired CONFLICT), start time passed, no invoice yet. | Awarded | Job time has started, or on the way as above | When the work is done, {name} sends you an invoice here. You pay them directly. Or on the way as above. | progress, otherParty, agreedPrice, description, photos | Ask to cancel booking, Report profile | Message |
| `owner.booked.invoiceSent` | The worker sent their invoice; it is not marked paid (FE-641). | Awarded | {name} sent you an invoice | Pay {name} directly, by one of the ways on the invoice. If something is wrong, dispute it. | progress, invoice, agreedPrice, otherParty, bookedTime, description, photos | Ask to cancel booking, Report profile | Message (Dispute invoice is on the invoice) |
| `owner.booked.invoiceDisputed` | The owner disputed the invoice. The booking stays open; reviews are open. | Awarded | You disputed the invoice | {name} has been told and can send a corrected invoice. You can leave a review now, or report them. | progress, invoice, agreedPrice, otherParty, bookedTime, reviews, description, photos | Ask to cancel booking, Report profile | Review, then Message |
| `owner.booked.rescheduleByMe` | Owner asked to move the booking (RESCHEDULING). | Awarded | Reschedule requested | You asked to move the booking. Waiting for {name}. | request, progress, bookedTime, otherParty, agreedPrice, description, photos | Withdraw request | Message |
| `owner.booked.rescheduleByThem` | The worker asked to move the booking (RESCHEDULING). | Awarded | {name} wants to move the booking | Pick one of their times, or propose others. | request, progress, bookedTime, otherParty, agreedPrice, description, photos | - | Message |
| `owner.booked.cancelByMe` | Owner asked to cancel the booking (CANCEL_REQUESTED; it can be asked for after the booked time too). | Awarded | Cancellation requested | You asked to cancel. Waiting for {name}. | request, progress, bookedTime, otherParty, agreedPrice, description, photos | Withdraw request | Message |
| `owner.booked.cancelByThem` | The worker asked to cancel the booking (CANCEL_REQUESTED; it can be asked for after the booked time too). | Awarded | {name} asked to cancel | Accept to cancel the booking, or keep it. | request, progress, bookedTime, otherParty, agreedPrice, description, photos | - | Message |
| `owner.completed` | Owner, booking COMPLETED: the worker marked their invoice paid (BE-155). | Completed | Job complete | The details below are your record of the work. | progress, record, invoice, otherParty, agreedPrice, bookedTime, reviews, description, photos | - | Review, then Get receipt |
| `owner.bookingCancelled` | Owner, booking CANCELLED (a cancel request was accepted). The task stays AWARDED. | Cancelled | Booking cancelled | When Reopen task is the main button (`canReopen`): The booking with {name} was cancelled. Reopen the task to take quotes again. Otherwise (Repost is): The booking with {name} was cancelled. Post the task again if you still need help. | record, invoice, otherParty, agreedPrice, reviews (the invoice and the reviews only when there are any) | - | Reopen task when the API says the owner can (`canReopen`, asks first; Repost stays in Help & actions), else Repost this task |
| `owner.cancelled` | Owner, task CANCELLED. | Cancelled | Task cancelled | Post it again if you still need help. | location, categories, description, photos, preferredTime, budget | - | Reopen task when the API says the owner can (`canReopen`, asks first; Repost stays in Help & actions) |
| `worker.booked.beforeStart` | Booked worker, booking ACTIVE, before the booked start. | Awarded | You are booked for this job | Coordinate the job in Messages. When it is done, send your invoice here and get paid directly. | progress, otherParty, agreedPrice, location, description, photos | Reschedule, Cancel booking | Message |
| `worker.booked.setOff` | The same, and the API lets them say they have set off (`canMarkOnTheWay`, FE-718). | Awarded | You are booked for this job | Tell {name} when you set off. Send your invoice when the work is done. | progress, location, otherParty, agreedPrice, description, photos | Reschedule, Cancel booking | I'm on my way |
| `worker.booked.onTheWay` | They said so, before the booked start (`Order.onTheWay`). | Awarded | You're on the way | You told {name} you're due about {time}. Send your invoice when the work is done. Without a time: You told {name} it may be more than 30 minutes. Send your invoice when the work is done. | progress, location, otherParty, agreedPrice, description, photos | Reschedule, Cancel booking | Message |
| `worker.booked.ready` | Booked worker, booking ACTIVE (or still stored in the retired CONFLICT), start time passed, no invoice yet. | Awarded | Job time has started | When the work is done, send your invoice. Mark it paid once you have been paid. | progress, location, otherParty, agreedPrice, description, photos | I'm on my way (while `canMarkOnTheWay`), Ask to cancel booking | Send invoice |
| `worker.booked.invoiceSent` | Booked worker sent their invoice; it is not marked paid. | Awarded | Invoice sent | Mark it paid once {name} has paid you. That completes the job. | progress, invoice, agreedPrice, otherParty, bookedTime, description, photos | Ask to cancel booking | Mark as paid (Change invoice is on the invoice) |
| `worker.booked.invoiceDisputed` | The owner disputed the invoice. Reviews are open. | Awarded | {name} disputed your invoice | Send a corrected invoice, or mark it paid if you have been paid. Reviews are open. | progress, invoice, agreedPrice, otherParty, bookedTime, reviews, description, photos | Ask to cancel booking | Send corrected invoice (Mark as paid and Leave a review are in the summary) |
| `worker.booked.rescheduleByMe` | Booked worker asked to move the booking (RESCHEDULING). | Awarded | Reschedule requested | You asked to move the booking. Waiting for {name}. | request, progress, bookedTime, otherParty, agreedPrice, location, description, photos | Withdraw request | Message |
| `worker.booked.rescheduleByThem` | The owner asked to move the booking (RESCHEDULING). | Awarded | {name} wants to move the booking | Pick one of their times, or propose others. | request, progress, bookedTime, otherParty, agreedPrice, location, description, photos | - | Message |
| `worker.booked.cancelByMe` | Booked worker asked to cancel the booking (CANCEL_REQUESTED; it can be asked for after the booked time too). | Awarded | Cancellation requested | You asked to cancel. Waiting for {name}. | request, progress, bookedTime, otherParty, agreedPrice, location, description, photos | Withdraw request | Message |
| `worker.booked.cancelByThem` | The owner asked to cancel the booking (CANCEL_REQUESTED; it can be asked for after the booked time too). | Awarded | {name} asked to cancel | Accept to cancel the booking, or keep it. | request, progress, bookedTime, otherParty, agreedPrice, location, description, photos | - | Message |
| `worker.completed` | Booked worker, booking COMPLETED. | Completed | Job complete | The details below are your record of the work. | progress, record, invoice, otherParty, agreedPrice, bookedTime, reviews, description, photos | - | Review, then Get receipt |
| `worker.bookingCancelled` | Booked worker, booking CANCELLED (a cancel request was accepted). | Cancelled | Booking cancelled | The booking with {name} was cancelled. Browse other tasks nearby. | record, invoice, otherParty, agreedPrice, reviews (the invoice and the reviews only when there are any) | - | Browse other tasks |
| `worker.open.notQuoted` | Worker (profile set up), task OPEN, no live quote from them (a withdrawn quote reads the same: they can quote again; a closed one is `worker.open.closed`). | Open | Open for quotes / Open for quotes - {count} so far | Send your price and availability to win this job. | location, categories, description, photos, postedBy, preferredTime, budget | - | Send quote |
| `worker.open.quoted` | Worker, task OPEN, their quote is PENDING. | Open | Quote sent | The customer has your quote. We will notify you of any response. | location, categories, description, photos, postedBy, preferredTime, myQuote | - | Edit quote |
| `worker.open.closed` | Worker, task OPEN, their quote is CLOSED: the booking it won ended early and the owner reopened the task (BE-113). It never comes back; they can send a new one. | Open | Quote closed | Your booking ended. You can send a new quote. | location, categories, description, photos, postedBy, preferredTime, budget | - | Send quote |
| `worker.bookedByOther` | Worker whose own quote is still PENDING, task AWARDED, `bookingStatus` BOOKED (BE-113). Status only: nobody told them, and they never learn who. | Awarded | Booked by someone else | Browse other tasks nearby. | myQuote, location, categories, postedBy, description, photos | Withdraw quote | Browse other tasks |
| `worker.completedByOther` | The same, `bookingStatus` COMPLETED. | Completed | Task completed | Browse other tasks nearby. | location, categories, postedBy, description, photos | Withdraw quote | Browse other tasks |
| `worker.otherBookingEnded` | The same, `bookingStatus` NONE: the booking was cancelled and the owner hasn't reopened the task (BE-116). Their quote still counts if it is. | Cancelled | Booking cancelled | The owner may reopen this task. Your quote still counts. | myQuote, location, categories, postedBy, description, photos | Withdraw quote | Browse other tasks |
| `customer.open` | Signed in without a worker profile, task OPEN. | Open | You can earn {amount} (an hour / a day; no budget: Open for quotes) | Become a worker to quote on this task. | location, categories, description, photos, postedBy, preferredTime, payment | - | Become a worker |
| `guest.open` | Signed out, task OPEN. | Open | You can earn {amount} (an hour / a day; no budget: Open for quotes) | Sign in as a worker to send a quote. | location, categories, description, photos, postedBy, preferredTime, payment | - | Sign in to quote |
| `visitor.awarded` | Anyone not on the booking (guest, customer, a worker without a live quote) on a booked task: AWARDED with `bookingStatus` BOOKED, or one this build doesn't expect. | Awarded | Worker booked | This task has been awarded to a worker. | location, categories, postedBy, description, photos | - | none |
| `visitor.completed` | The same, `bookingStatus` COMPLETED. | Completed | Task completed | This task is no longer taking quotes. | location, categories, postedBy, description, photos | - | none |
| `visitor.cancelled` | Anyone except the owner on a CANCELLED task. | Cancelled | Task cancelled | This task is no longer active. | location, categories, postedBy, description, photos | - | none |

**Booking rules since BE-125 (11 Nov 2026, FE-545).** Cancel booking ends the
booking on the viewer's own until 24 hours before the booked start
(`Order.oneSidedCancelUntil`, `cancelOrder`), behind a warning that it ends it
for both and cannot be undone; that holds with a request pending too. Inside
the last 24 hours, and after the booked time, it asks the other party, who
accepts or keeps the booking (`cancelByMe` / `cancelByThem`). A reschedule has no
reject: in `rescheduleByThem` the viewer uses one of the times, or proposes
other times, which replace theirs (`OrderRescheduleDialog` with `counter`);
"Keep current time" is gone (`declineReschedule` stays in the API for
installed apps). `useOrderRequestOptions` holds the rules for the task page
and the Messages thread.

## On the way (FE-718, Ryan 23 Dec 2026)

The booked worker says it with one tap and then "How far away are you?"
(`OnTheWayDialog`): about 10, 20 or 30 minutes, or "Longer, or not sure". Each
sends at once (`markOrderOnTheWay`); the customer gets a push and a line in the
chat. No location is collected.

- **When:** `Order.canMarkOnTheWay`, the API's answer: from 3 hours before the
  booked start to 12 hours after it, once for each booked time, and not once an
  invoice is sent or while a request waits. The page never works it out.
  `permissions.canMarkOnTheWay` leaves out a frozen booking, which the API's
  answer does not look at.
- **Where:** the green main button before the start (`worker.booked.setOff`).
  From the start that is Send invoice, so it is the first row of Help & actions,
  and a plain button in the Messages booking drawer.
- **While it holds** (`Order.onTheWay`): the customer's page is headed "{name}
  is on the way" with the time they are due, before the booked start or after
  it, and the worker's says what the customer was told until the start. The API
  ends it an hour past that time, or three hours after the tap when there is
  none.

## Asked to quote (FE-507)

A customer can ask one worker to quote on an open task (wiki
`Quote-Invitations.md`). Two small additions, neither a new view:

- **Owner, Quotes section:** `task.quoteInvitations` (owner only) is the
  "Asked to quote" group after the quotes: avatar, name and "No quote yet",
  each linking to the worker's profile. Only when the list is not empty, and
  it keeps the section on screen when there are no quotes yet (with the
  section's "Workers can send quotes while your task is open." line).
- **Worker, `worker.open.notQuoted`:** while `task.viewerQuoteInvitation`
  exists and `dismissed` is false, a one-line note by Send quote: "{customer}
  asked you to quote" (`taskDetailMainCtaModel` `invitedBy`). It is gone once
  they say Not for me (in Messages' bottom pin). `worker.open.closed` and the
  other views do not carry it.

After Post a task carried a worker (`?askWorker=<24-hex id>`), the owner's page
asks "Ask {name} to quote on this task?" (`TaskAskAfterPost`): only when that
worker's profile says the viewer can ask, and the parameter leaves the address
at once.

## Rules worth knowing

- The task status enum is OPEN, AWARDED, CANCELLED, DRAFT. There is no
  CLOSED, and a finished job stays AWARDED; completion lives on the order,
  and, for viewers without the order, on `Task.bookingStatus`.
- Done, Failed and "conflict" are retired (BE-155). A CANCELLED order is
  `bookingCancelled`. An order still stored in CONFLICT reads as a live
  booking: `*.booked.ready` until it has an invoice.
- A pending request wins over the invoice, so a cancel asked on a booking
  with an invoice shows the `cancelByMe` / `cancelByThem` view.
- `Task.quotes` omits WITHDRAWN and EXPIRED quotes, so a worker who withdrew
  sees `worker.open.notQuoted` and can quote again.
- The owner can't decline a quote (BE-113, decided 24 Oct): one quote per
  task, and Accept is the only answer. Accepting leaves the other quotes
  PENDING, with no flash, push or log line for their workers, so a reopen
  can bring them back. When a booking ends early and the owner reopens the
  task, the booked worker's quote becomes CLOSED and the others can be
  accepted again.
- `Task.bookingStatus` (BE-113) is NONE, BOOKED or COMPLETED, the same for
  every viewer, and never says who is booked; `Task.status` stays AWARDED for
  both a booking and a finished job. A booked or completed task opens
  read-only for anyone, guests included, but search lists open tasks only.
  An AWARDED task whose booking was cancelled is NONE, and is only for its
  owner and the booked worker until the owner reopens it.
- A worker's own quote changes their view only while it is PENDING, or CLOSED
  on an open task. On an AWARDED task a PENDING quote reads from
  `bookingStatus`: BOOKED is `worker.bookedByOther`, COMPLETED is
  `worker.completedByOther`, NONE (the booking was cancelled or failed and
  the owner hasn't reopened the task, BE-116) is `worker.otherBookingEnded`.
  Since BE-116 a worker with a quote on the task can open it in that state.
  Any other status (withdrawn, one web doesn't
  know yet) reads like no quote: `worker.open.notQuoted` while the task is
  open, so they can quote again, and `visitor.awarded` / `visitor.completed`
  once it is booked. So does a CLOSED quote on a task that is booked again,
  or whose booking ended. A `bookingStatus` web doesn't expect on an AWARDED
  task reads `visitor.awarded`, and so does NONE for anyone without a pending
  quote. The Quotes section's badge says Accepted, or a neutral
  Closed for any other finished status, and never raw status text.
- A reopen closes the booked worker's quote (`worker.open.closed`) and leaves
  the others PENDING, so any of them can be accepted. Workers with a pending
  quote get a TASK_REOPENED flash then; nothing told them when someone else
  was booked.
- Accept shows only on a PENDING quote of an OPEN task (`canAcceptQuote`).
  Edit quote needs an OPEN task too (`hasPendingQuote`). Withdraw stays on
  any PENDING quote (`canWithdrawQuote`), booked task or not: the quote page
  has it while the task is open, and the Messages thread menu has it always.
  Once the task is booked, or its booking ended, the quote page sends the
  worker back to the task, where Help & actions has Withdraw quote on
  `worker.bookedByOther`, `worker.completedByOther` and
  `worker.otherBookingEnded` (`availableActions`; the same confirm and
  mutation as the thread menu, and the API no longer tells the owner, BE-116).
  Not on a suspended task.
- Only the owner learns who sent a quote (BE-105). Anyone else, guests
  included, gets the other PENDING quotes with no `workerUserId` or
  `worker` while the task is OPEN, plus their own quote at any status; once
  it isn't OPEN, only their own. The Quotes section lists the others as
  "Worker" with the price, times, message and when it was sent (FE-370);
  the viewer's own quote stays in the summary.
- API contract: an AWARDED task returns the order for its poster and booked
  worker. Without it the owner falls back to `visitor.awarded`.
- A reopened task (BE-108) can have more than one order, the old ones
  CANCELLED. The booking the page is about is `currentTaskOrder`
  (`src/utils/orderHelpers.ts`): a live one (booked or CONFLICT), else the
  newest by `createdAt`, and none while the task is OPEN or DRAFT, so a
  reopened task reads as `owner.open.*`, not its old booking. My tasks picks
  it the same way (the Expo app's `currentOrder`).

## Suspensions (BE-108)

Ops can suspend a task, and suspending a user suspends the tasks they
posted and freezes their quotes and bookings. Nothing is deleted; lifting it
restores everything. Copy is shared with the Expo app word for word (en +
zh-HK), and so are the names and rules below.

### The notice: `getTaskNoticeView({ suspension, order, viewer })`

A notice card at the top of the Overview, above the summary
(`../components/overview/TaskSuspensionNotice.tsx`, an `@ui` InfoBar). Each
name has one config file here (`notice.*.ts`, `TASK_NOTICE_VIEWS`); copy is
under `notice` and `reopen` in `../i11n.json`. `{name}` is
`Order.counterpartySuspension.name`, else the poster's name
(`taskNoticePersonName`).

| Notice | Who / when | Title | Body | Action |
|---|---|---|---|---|
| `notice.owner.taskSuspended` | Owner, `Task.suspension.bySlashie`. | This task is suspended | Slashie has suspended this task, so no one can quote, book or message on it. Contact support if you think this is a mistake. | Contact support (`mailto:` the app's contact address, admin@slashie.app) |
| `notice.owner.workerSuspended` | Customer, live booking, `counterpartySuspension.role` WORKER and `canReopen`. | {name}'s account has been suspended | This booking is on hold. Reopen the task to cancel it and choose another quote. | Reopen task |
| `notice.owner.workerSuspendedOnHold` | The same with `canReopen` false. | {name}'s account has been suspended | This booking is on hold. You can't message, reschedule or use the invoice while their account is suspended. | none |
| `notice.worker.customerSuspended` | Booked worker, live booking, `counterpartySuspension.role` CUSTOMER or `Task.suspension.posterSuspended`. | {name}'s account has been suspended | This booking is on hold. You can't message, reschedule or use the invoice while their account is suspended. | none |
| `notice.worker.taskSuspended` | Booked worker (live booking or CONFLICT) or quoting worker (own quote PENDING), `Task.suspension.bySlashie`. Wins over the poster's suspension. | This task is suspended | Slashie has suspended this task. Your quote and any booking are on hold until it's restored. | none |
| `notice.worker.posterSuspended` | Quoting worker with no booking, `Task.suspension.posterSuspended`; {name} is the poster. | {name}'s account has been suspended | Your quote is on hold while their account is suspended. | none |

No notice once the booking has finished, for a quote that isn't pending, for
anyone not on the booking or quoting, or for an owner whose own account is
suspended (the app-wide banner says so).

### Reopen task

`permissions.canReopen` is the API's own answer (`Task.canReopen`, BE-113):
true only for the owner, when `reopenTask` would succeed. That is a
CANCELLED task, an AWARDED task whose booking was cancelled with nothing
live or completed, and a live booking
whose worker is suspended; never a suspended task or a completed booking.
Web keeps no reopen rules of its own, so it follows the API.

The sub-line next to Reopen task: on `owner.bookingCancelled`, while
`canReopen` is true, it reads "The booking with {name} was cancelled. Reopen
the task to take quotes again." (`reopenSubline`, the swap of
`bookingCancelledOwnerSubline` for `bookingCancelledOwnerReopenSubline`).
When Repost is the main button it stays "Post the task again if you still
need help."

Analytics: a successful reopen sends `task_reopened` (`task_id`, `from`) and a
refused one `task_reopen_fail` (`task_id`, `from`, `error_code`, "unknown"
when the API gave none), after cookie consent, as the Expo app does.
`from` is `booking` (a live booking whose worker is suspended), `bookingEnded`
(the order is CANCELLED and the task itself isn't cancelled) or `cancelled` (the task was cancelled, or
there is no booking behind it); `taskReopenFrom`.

Where it shows: the main button of `owner.cancelled`, and of
`owner.bookingCancelled` in place of Repost
(`availablePrimaryAction`; Repost stays in Help & actions, and is the main
button again when `canReopen` is false), and the `notice.owner.workerSuspended`
action. Each opens `ReopenTaskDialog` ("Reopen this task?", Reopen task /
Not now). Its body says the booking with {name} will be cancelled only for a
live booking with a suspended worker (`Order.counterpartySuspension.canReopen`);
otherwise that the task takes quotes again and workers with pending quotes
will be told. Then it calls `reopenTask`. On success the task refetches
(status, quotes, orders, `canReopen`, Activity), as do My tasks
(`MyRequests`, `MyOrders`) and the Messages inbox, and "Task reopened"
shows. A refusal shows its copy (`serverErrors`: TASK_SUSPENDED,
COUNTERPARTY_SUSPENDED, TASK_ALREADY_OPEN, TASK_NOT_REOPENABLE,
WORKER_NOT_SUSPENDED, TASK_CHANGED, ACCOUNT_DISABLED; anything else falls
back to the shared error copy) as a toast, keeps the dialog open and
reloads the task.

### Frozen

## Slashie Pro: Find worker (FE-603)

On `owner.open.noQuotes`, an owner whose account has Slashie Pro
(`me.membership.hasPro`, the account's own, never a worker-only check) gets
**Find worker** as the main button in place of Preview (`withFindWorker`). Once
there is a quote, Compare quotes has the button and Find worker is a row in
Help & actions (FE-682). It
opens `/tasks/[slug]/find-worker`: the workers who fit the task's categories
and area, best match first, each with Ask to quote (the same invitation as on
a worker's profile). Preview moves to Help & actions as "Preview task". No
view names `findWorker`: the provider swaps it in. A suspended task keeps
Preview, since the API refuses the list.

A task marked urgent (`Task.isUrgent`, a Pro feature) shows an "Urgent" tag
after the status pill on the title's line, and on its home card after the
time tag.

`permissions.isSuspended`: the task is suspended (for any reason).
`permissions.isFrozen`: that, or the current booking's other party is
suspended. The summary reads the same, but nothing the API would refuse is
offered:

- Help & actions: no booking actions (Report profile stays for the customer
  once there can be an invoice), no Edit or Cancel task on a suspended task. Share, Repost, safety and
  Report task stay.
- Main button (`availablePrimaryAction`): Preview in place of Compare quotes
  (none can be accepted), and no Send quote, Edit quote, I'm on my way, Send
  invoice, Mark as paid, Reopen (on a suspended task) or Review; Get receipt stays once
  the viewer has reviewed. Message, Preview, Repost and Browse stay.
- Request answers, the request "lapses" note, the invoice's buttons and review
  Edit are hidden. The invoice itself still shows.
- The Quotes section: no Accept on a suspended task; a quote whose worker is
  suspended (`Quote.workerSuspended`) shows "Account suspended" with Accept
  off, and is never Best match.
- The review page says why (`serverErrors.TASK_SUSPENDED` /
  `COUNTERPARTY_SUSPENDED`) instead of the form.
- Messages pauses its composer (`../../../../(messages)/messages/views/README.md`).
- A request refused with TASK_SUSPENDED, COUNTERPARTY_SUSPENDED, TASK_CHANGED
  or ORDER_CHANGED reloads the task, so the page catches up.

The Activity log has lines for TASK_REOPENED (you / named / anon), and
TASK_SUSPENDED by `suspensionReason` (SLASHIE, POSTER_SUSPENDED) and
TASK_UNSUSPENDED, which the owner's guest preview leaves out (guests never
get them).

A non-party opening a suspended task gets NOT_FOUND from `task(id)`; the
page shows the existing "Task not found" card.
