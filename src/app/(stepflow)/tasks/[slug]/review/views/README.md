# What the review page shows

`getReviewView` picks one situation for `/tasks/[id]/review`. The first row that
fits wins. `TaskReviewScreen` draws it.

| View | Who and when | What they see |
|---|---|---|
| `loading` | The task, the account or the review is still loading | The form's shape, filling in |
| `guest` | Signed out | A card: log in, then back here |
| `loadFailed` | The task, the account or the review could not be loaded | A card: check the connection, Try again |
| `notParty` | Signed in, but not the customer or the booked worker | A card: who can review it, back to the task |
| `locked` | Their review is more than 48 hours old | Their stars, comment and date, read only |
| `taskSuspended` | The task is suspended (BE-108) | A card: why nothing can change, back to the task |
| `counterpartySuspended` | The other person's account is suspended | The same, with that reason |
| `editReview` | Their review is less than 48 hours old | The form with their review in it |
| `cancelled` | The booking or the task was cancelled before reviews opened | A card: nothing to review, back to the task |
| `notFinished` | The invoice is not paid or disputed yet | A card: when it opens, back to the task |
| `newReview` | The customer or the booked worker, once the invoice is paid or disputed | The form |
| `cannotReview` | The API would refuse a review for another reason | A card: open the task |

The page is about the booking its link names (`?orderId=`) when that booking is
theirs, and about their current one otherwise: a task that was reopened can have
had two.
