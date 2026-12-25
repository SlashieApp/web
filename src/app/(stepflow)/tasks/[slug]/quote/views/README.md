# What the quote page shows

`getQuoteView` picks one situation for `/tasks/[id]/quote`. The first row that
fits wins. `TaskQuoteFlow` draws it.

| View | Who and when | What they see |
|---|---|---|
| `loadFailed` | The task, their account or their own quote could not be loaded | A card: check the connection, Try again |
| `loading` | Signed in, account still loading, or the task when the server could not send it | The brand splash |
| `notFound` | The server could not ask for the task, and there is none | The "Task not found" card |
| `owner` | The customer who posted the task | A card: it is their task, back to it |
| `accepted` | The worker whose quote was accepted | A card: the quote can't be edited now, back to the task |
| `closed` | The task is booked, done or cancelled | A card: it takes no more quotes, back to the task |
| `cannotSend` | The task is suspended, or an open task already has its worker | A card: not available for quoting, back to the task |
| `guest` | Signed out | A card: log in, then back here |
| `verifyEmail` | Email not verified | A card: check the inbox, then back here |
| `workerProfile` | Worker profile missing or not finished | A card: create it, then back here |
| `limitReached` | No free quotes left this month, and no quote on this task | A card: go unlimited |
| `editQuote` | Their quote is waiting for an answer | The form with their quote in it, and Withdraw |
| `newQuote` | Everyone else | The form |

After a quote is sent or withdrawn, the page keeps showing the form until the
task's page opens, so new data never flashes a different card.
