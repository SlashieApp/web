# Create task views

`/tasks/create` (FE-295, FE-706): five steps. Pick the spot on the map and give
the exact address on one screen, say what needs doing, add details if they
help, give the timing and the budget together, then review what workers will
see and post. Product rules: wiki
`01-Product/Create-Task-Location-First-Flow.md`.

`getCreateTaskView({ session, step })` picks the view. Each view has one
config file here; `index.ts` maps names to configs (`CREATE_TASK_VIEWS`) and
lists the steps in order (`CREATE_TASK_STEPS`). `components/CreateTaskScreen`
renders a step's `sections` in order and checks its `fields` before moving on.
A step that asks two things is made of parts (`create.address`,
`create.timing`, `create.budget`): the block each draws and the fields it asks
for.
Copy lives in `../i11n.json` (en + zh-HK); form errors are copy keys in
`errors` (`taskFieldError`).

| View | Who, when | Map | Sections | Main action |
|---|---|---|---|---|
| `create.signIn` | Signed out | none | none: log in, then back here with the query kept | none |
| `create.loading` | The account is loading | none | Splash | none |
| `create.loadError` | The account didn't load | none | We couldn't load your account | Try again, Back to search |
| `create.verifyEmail` | Signed in, email not verified (FE-447) | none | "Verify your email to post", "Verify your email before you post.", and "Confirm {email} before posting a task." | Verify email (goes to `/verify-email/sent?next=` this page, so Continue there comes back to Post a task) |
| `create.location` | Step 1 | Full | "Where is the task?", that workers only see this approximate area, and "Workers will see: {town}" (or "Move the map to set the area.") under the pin; then **Exact address** (required, private): "Use {address}", line 1, line 2, city, county, postcode | Continue |
| `create.details` | Step 2, "Task" | Band on desktop; phones: none | "What needs doing?": title, Ask AI (below), categories | Continue |
| `create.photos` | Step 3, "Details" | Band on desktop; phones: none | Optional: description, Ask AI (below), then photos (up to 10, each up to 10 MB; public, so no house numbers or faces) | Continue (waits while a HEIC converts) |
| `create.timingBudget` | Step 4, "Timing and budget" | Band on desktop; phones: none | **When do you need it?** Flexible / Before a date / On a date and time (the picker starts today in London, `londonToday`, as the API checks), Mark as urgent. **Do you have a budget in mind?** Set a budget (the amount, then what it's for with Slashie Pro) or Open budget, then the payment methods | Continue |
| `create.review` | Step 5 | Band on desktop; phones: none | What workers will see (each row edits its step), then the exact address in its own box, marked private | Post task |

## Across steps

- **The map** is one Mapbox instance. On the location step it is the map the
  poster moves; on desktop it then shrinks to a still band (task detail's)
  with a "Near {town} · Change" chip back to it. Reduced motion: no height
  animation. Its style, pin, halo, search bar and locate-me are shared with
  Edit task's map (`components/layout/map/`, FE-356).
- **The location step on phones and tablets:** the map is the top of the page
  (`COMPACT_MAP_H`: 40% of the window, 160 to 420) and the form is a sheet
  over its foot, so the pin and the start of the address share the first
  screen. The page scrolls; Continue stays pinned. What workers will see is
  written on the map, under the pin (`TaskAreaChip`), next to what it is
  about.
- **The location step on desktop:** the map fills the stage and the form is a
  420 card under the search bar. The page is one window tall: on a short
  window the form scrolls inside the card, and the card ends above an open
  cookie banner.
- **Phones and tablets, from step 2** (`map: 'desktopBand'`, FE-355): the form
  takes the whole screen: the header with Close and the progress strip, the
  step heading, the fields, and the pinned Back and Continue. No band and no
  chip (the review's Area row has Edit). Leaving the location step the form
  slides up over the map (300 ms, the standard easing); Back brings the map
  and its sheet in again. Between full-screen steps only the content changes.
  Reduced motion: no slide.
- **The exact address** (FE-352, FE-706): typing there never moves a chosen
  pin. "Use {address}" names the pin's address and copies it only when tapped
  (FE-209). After a search it is the address found, never the words typed, and
  it fills only the parts the map knows.
- **Continue on the location step** checks the pin and the address together.
  With no pin chosen, a complete address places it; part of one never does,
  and then only the address says what is missing. The London start is never
  posted.
- **Start centre:** a `/search` centre, else current location, else London
  (camera only, never a chosen pin).
- **Email check** (FE-447): an account with an unverified email gets
  `create.verifyEmail` before the first step, as in the app, so it never fills
  in the flow to be stopped at Review. Verify email opens
  `/verify-email/sent?next=` this page (the app's `/auth/verify-email?sent=1`;
  web's `/verify-email` only takes the emailed `token`). The screen re-reads
  the account once when it shows, in case the email was verified in another
  tab. `submit` still checks `emailVerified` and says "Verify your email
  before you post." as a guard.
- **Draft:** answers and the step are kept on this browser for 7 days
  (`createTaskDraft`), restored with "We kept your unfinished task · Start
  over" on the step they were on. Not kept: photos. A draft saved by the seven
  steps opens on the step that took its step in (`JOINED_STEPS`: address to
  location, timing or budget to timing and budget). A repost or a `/search`
  start wins over a draft. Cleared once the task is posted.
- **Repost** (`?repost=<id>`): title, categories, description, location and
  budget are copied once; not timing, photos or contact.
- **Stepper** (desktop): any step already reached is a button. Phones use the
  progress strip ("Step 3 of 5 · Details"), Back and the review's Edit
  buttons.
- **Errors:** checked on Continue, then as you type. The first problem comes
  to the middle of the screen and takes the focus (`showFirstProblem`). Post
  task re-checks everything and goes to the first step with a problem
  (`createTaskFirstErroredStep`; never the details step, which is optional).
- **What an answer opens** (the amount, the open budget note) stays above the
  pinned bar (`Reveal keepInView`).
- **Ask AI** (FE-769, Slashie Pro): a button under the title and under the
  description opens a panel that writes them. A draft goes into the form only
  when the poster taps it, with Undo. Only the title, description and
  categories are sent, never the address or photos. The chat lives as long as
  the page. Without Pro the button is locked with the Pro tag; while the API's
  `WEB_ASK_AI` is off it isn't there (`src/content/askAi/`).
- **Dates:** Before and On a date need a real day that is today or later in
  London (`dateRequired`, `dateInvalid`, `dateInPast`); the API's
  DATE_REQUIRED, INVALID_DATE and DATE_IN_PAST show `serverErrors` copy.
- **Photos:** optional, on the details step (FE-355). Each takes a slot (0 to
  9) and must be an allowed type (jpg, jpeg, png, webp, heic, heif, avif),
  from the file name or else its type (`utils/taskImageKeys.ts`); a picture
  of another type, GIF included, is refused when picked ("Use a JPG, PNG,
  WebP, HEIC or AVIF photo"). A HEIC this browser can't show is converted
  first ("Converting photo…"); Continue and Post wait for it (FE-341). Each
  upload is `createImageUpload`, a PUT, then `finalizeTaskImage`, which
  stores the slot as a metadata-free JPEG. Uploads only run while the task
  is OPEN or DRAFT.
- **Posting:** one at a time, and never twice (`publishOnce`). Photos upload
  after the task exists, and Post says which one it's on (FE-341); any that
  fail are counted in a toast and the rest still upload. Then the task page
  replaces this one.
