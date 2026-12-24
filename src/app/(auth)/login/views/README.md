# Login views

`/login` shows one view at a time. `getLoginView({ session, retryInSeconds,
securityCheckRequired })` picks it; each view has one config file in this
folder (sign-in column or splash, security check, primary action) and
`index.ts` maps names to configs. `components/LoginScreen.tsx` holds the state
and `components/LoginPanel.tsx` only renders the config, inside the shared
auth shell and card (`components/ui/AuthShell`, `AuthCard`) every auth page
uses.
`LoginPanel.stories.tsx` has a story per view, message and notice.

Log in and Sign up sit in the wave shell (`components/wave/AuthWaveShell`,
FE-664): a dark header with drifting green bands over a white sheet with a
curved top. The shell is in the auth layout, so it stays mounted between
/login and /register and morphs between them (the sheet rises on Sign up,
the crest moves across, the logo makes way for Back, the form slides in from
the side you are heading to). The first visit in a tab opens on a splash: the
logo centred on the ink, then the sheet rises and the card fades up in steps.
Under reduced motion it is a short fade and nothing travels.

The layout (FE-668) is the same on both pages. The page's title and subtitle
are in the lower part of the dark header, just above the sheet's curve: the
shell reads them from the page's own copy. On the sheet the form comes first,
its fields on show from the start as underline fields with a leading icon
(`Input variant="underline"`; the label is kept for assistive technology and
not drawn, so the placeholder is the field's name). Under the main button
come "Or continue with" and Google and Apple as round icon buttons
(`AuthSocialRow`), then the link to the other page. On Log in, "Keep me signed
in" and "Forgot password?" share one row under Password, and the consent line
sits under Google and Apple, the only ways in there that can make an account.
On Sign up the consent line and the marketing box sit right above Create
account.

Customer, worker and owner see the same page and land in the same place, so
views are states, not roles. Copy lives in `../i11n.json` (en + zh-HK).

| View | Who / when | Shows | Primary action |
|---|---|---|---|
| `checkingSession` | The request has a session cookie (read on the server, so the form never flashes). Leaves for `next` (or /search) when the session is valid; falls back to `signIn` when it isn't. | The shell's splash holds (logo centred, "Just a moment…" under it) until the check ends (`AuthWaveHold`); if the sheet is already up, the branded wait on the sheet | none |
| `signIn` | Signed out. | The sign-in form: Email and Password, then Google and Apple as round buttons; Create account under it | Log in |
| `securityCheck` | Third failed attempt in this tab, or the API answered `CAPTCHA_REQUIRED` / `CAPTCHA_FAILED`. | `signIn` plus the security check (Turnstile) | Log in, enabled once the check is solved |
| `rateLimited` | The API answered `LOGIN_RATE_LIMITED` or `LOGIN_LOCKED` with `retryAfterSeconds`, until the countdown ends. | `signIn` | "Try again in {seconds}s" (disabled) |

## Messages

The line above the main button after a failed attempt, from
`loginMessageFor(error)`. It stays until the next attempt. Shared messages
are worded once in `../../components/i11n.json` (`messages`) and used by
every auth form.

| Message | When | Copy |
|---|---|---|
| `invalidCredentials` | `INVALID_CREDENTIALS` | Email or password is incorrect. |
| `securityCheckRequired` | `CAPTCHA_REQUIRED` | Complete the security check to continue. (shared) |
| `securityCheckFailed` | `CAPTCHA_FAILED` | Security check failed or expired. Complete it again and retry. (shared) |
| `rateLimited` | `LOGIN_RATE_LIMITED`, `LOGIN_LOCKED` | Too many attempts right now. Wait a bit and try again. (shared) |
| `networkError` | The request never reached the API (fetch failed, bad gateway). | Can't reach Slashie. Check your connection and try again. (shared) |
| `failed` | Anything else. | We couldn't log you in. Try again. |

## Notices

From the link that brought them here, shown above the sign-in options in
every form view.

| Notice | Link | Copy |
|---|---|---|
| Deletion scheduled | `?deletion=YYYY-MM-DD` (after requesting deletion) | Your account will be deleted on {date}. Log in before then to restore it. |
| Deletion scheduled, no date | `?deletion=1` | Your account will be deleted in 30 days. Log in before then to restore it. |
| Restore | `?restore=1` (deletion emails) | Log in to restore your account. You'll be asked to confirm. |

## After sign-in

Email sign-in goes to `next` (validated, same-origin only) or /search. Google
and Apple go through `resolvePostAuthRedirect` (unverified emails to
/verify-email/sent) until FE-304 replaces that with the verification code
modal (blocked by BE-84). A suspended account signs in and sees the suspended
banner; an account waiting for deletion signs in to the app-wide restore
screen.
