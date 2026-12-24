# Worker setup views

`/worker/setup` (FE-296): someone becomes a worker. Six screens in the
step-flow shell (`StepFlowHeader`, `StepFlowLayout`: a rail on desktop, a
progress strip on phones). Product rules: wiki
`01-Product/Worker-Setup-Page.md`.

`getWorkerSetupView({ status, screen })` picks the view; each has one config
file here and `index.ts` maps names to configs (`WORKER_SETUP_VIEWS`).
`components/ui/shared/WorkerSetupAuthGate` asks about the session,
`components/WorkerSetupScreen` about the rest. A screen's config lists the API
sub-steps it saves (in order), the sections it renders
(`components/ui/steps/WorkerSetupStepContent`) and its button. Copy lives in
`../i11n.json` (en + zh-HK).

| View | Who, when | Shows | Saves | Button |
|---|---|---|---|---|
| `setup.signIn` | Signed out, or the session expired | none: log in, then back here with `?next` | | |
| `setup.loading` | The account or the setup record is loading | Splash | | |
| `setup.loadError` | The setup record didn't load (in the gate: the account) | We couldn't load your setup | | Try again, Leave setup |
| `setup.complete` | Already a worker | Splash while sent to `?next`, else `/profile` | | |
| `setup.about` | Step 1 | First and last name, date of birth (private, 18 or over), profile photo | `profile.details`, `profile.photo` | Continue |
| `setup.work` | Step 2 | Main trade, skills (3 to 12, the trade's suggestions), years of experience, qualifications (optional) | `services.skills`, `services.experience` | Continue |
| `setup.profile` | Step 3 | Headline (starts from the trade and years), bio, work photos (optional) | `profile.bio`, `verify.portfolio` | Continue |
| `setup.area` | Step 4 | Town or postcode, an approximate map and the town customers see, travel distance (optional: 5, 10, 15, 25 or 50 miles) | `area.location`, `area.travel` | Continue |
| `setup.phone` | Step 5 | Verify a phone (the API won't finish setup without one) | `verify.phone` | Continue |
| `setup.identity` | Checks on: step 6 | ID check status. No provider yet, so it says "coming soon" and can be passed | | Continue |
| `setup.rightToWork` | Checks on: step 7 | Right to work status, the recorded end date, and a share code field (W + 8 characters). While the API offers it, a choice of two: that, or a manual check of a British or Irish passport (nothing to type or upload) | `submitWorkerRightToWorkShareCode` when typed, `requestWorkerManualRightToWorkCheck` when the passport is chosen and not already waiting | Continue |
| `setup.taxDetails` | Checks on: step 8 | Tax details status, NI number or UTR (never shown back), uses the date of birth from About you | `setWorkerTaxDetails` when typed | Continue (Done in the checks-only flow) |
| `setup.review` | Step 6 (step 9 with checks) | Profile strength with links to fix gaps, the profile as customers see it, notes | `review.submit` | Start quoting |

Precedence: the session, then the record (loading, failed, complete), then
the screen.

## How it moves

- It opens at the first screen not done, in this order (`resumeScreen`). A
  screen is done when its required sub-steps are saved; travel distance and
  work photos are optional, as in the API, which takes sub-steps in any order.
- Continue checks the screen (`validateWorkerSetupScreen`), saves its
  sub-steps in order and opens the next screen; the new title takes focus. A
  problem scrolls to and focuses the first field with an error, and editing a
  field clears only its error.
- The rail opens done screens and the next one; Back goes one screen back
  without saving. What the worker typed stays in the form across screens:
  saves don't reload it from the API.
- The headline starts from the suggestion when the profile screen opens
  empty; "Use …" puts the suggestion back.
- Start quoting finishes setup and goes back to `?next` (a task to quote) or
  home, with a toast. When the email isn't verified the toast says that's
  next, since quoting needs it.

## Checks (FE-643)

The three check screens show only when the API's `workerVerificationSettings` reports `storageAvailable` or `gateEnabled`. Otherwise setup stays six screens.

- New workers get them after Phone and before Review (`profileAndChecks`).
- A worker who already finished setup reaches them alone at `/worker/setup?checks=1`, or is sent there when the gate is on and a check is missing (`checks`).
- Gate off: every check can be passed without filling it in. Gate on: right to work and tax details are needed; the ID check can be passed while no provider is connected.
- The state of each check (not started, pending, verified, failed, expired, recheck needed) is named in `checks.ts`.

### A British or Irish passport (BE-174)

British and Irish passport holders cannot get a share code. Until a provider checks passports (BE-160), they ask for a manual check in the right to work step: choose "British or Irish passport", then Continue. The step turns to "Being checked", a toast says a Slashie admin will reach out, and the admin records the result. **No photo, copy or number of the passport is asked for, uploaded or kept.**

- **It shows only while the API offers it** (`rightToWork.passportAvailable`). When it is not offered, the step has the share code alone, a line says passport checks are not open yet, and the states that would name the check use the words in `shareCodeOnly`. A worker whose passport check is waiting keeps the choice, so they can change to a share code. `passportOffered` and `getRightToWorkCopy` (`checks.ts`) decide, for the Profile card too.
- The states with their own words are `passportPending`, `passportRenewalPending` and `passportFailed`; a passed or expired check reads the same whichever way it was done. The API's `pendingMethod` says what is waiting, `method` how the last check was done.
- The step starts on the share code. It starts on the passport only while that check is waiting, so going past the step after a failed check never asks for another by itself.
- `rightToWorkToSend` (`helpers/workerSetupChecks.ts`) decides what Continue sends. The newest choice takes the place of the one that is waiting: a passport request drops the share code, and a share code drops the passport request.
