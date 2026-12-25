# Slashie UI Consistency Guide

Single source of truth for tokens, shells, primitives, and migration status for the
design-system modernization pass (FE-47). Quality bar: systematic variants (Uber Base),
trust-focused card hierarchy and whitespace (Airbnb) — while staying distinctly Slashie
(green `#00DC82`, map-first marketplace).

Last updated: 2026-12-24 · Owner: web
**Architecture / layering:** see [Coding Guidebook](./coding-guidebook.md).

---

## 1. Token source of truth

| Concern | Canonical source | Notes |
| --- | --- | --- |
| Chakra-rendered UI | [`src/theme/chakraSystem.ts`](../src/theme/chakraSystem.ts) | `tokens` + `semanticTokens` for light/dark systems. **All component styling resolves here.** |
| Raw consumers (Mapbox, SVG, layout meta, stories) | [`src/theme/brand.ts`](../src/theme/brand.ts) | Plain string constants for code that cannot read Chakra tokens. Ramp **mirrors** the Chakra `primary` scale. |
| Server-safe re-export | [`src/theme/system.ts`](../src/theme/system.ts) | `export * from './brand'` + `./styles`. Import from here in server components. |

**Rule:** never hardcode a hex in feature code. Use a Chakra token (`primary`, `bg`,
`badgeBg`, etc.) inside components; use a `brand.ts` constant only for non-Chakra
consumers (map layers, static image URLs, `<meta theme-color>`).

### Colors

| Token | Light value | Use |
| --- | --- | --- |
| `primary` | `#00DC82` | Primary CTA fill, quotes/money/map accents. **Dark text only.** |
| `primaryHover` | `#00AB63` | Hover/active on primary surfaces. |
| `primary.500 / .600` | `#00DC82` / `#00AB63` | Ramp steps; `.600` for text/icon on light bg. |
| `bg` | `#FAFAFA` | App background. |
| `neutral.0 / .50 / .100` | `#FFFFFF` / `#FAFAFA` / `#F4F4F5` | Surface, canvas, subtle fill. The neutral ramp is zinc (FE-469); only the ink keeps its green undertone. |
| `neutral.900` | `#0A1512` | Primary text (ink). |
| `badgeBg / badgeFg` | `#D9F4E5` / `#00AB63` | Metadata chips. |

Brand green `#00DC82` with ink text `#0A1512` = **10.24:1** (passes WCAG AAA).
White text on green = 1.82:1 (**fails** — never use white text on green).

Light roles (FE-469): `text.muted` `#52525B`, `text.subtle` `#6B6B74` (5.1:1 on `#FAFAFA`, 4.8:1 on `#F4F4F5`),
`border.default` `#E4E4E7`, `border.strong` `#D4D4D8`, `border.hover` `#A1A1AA`. Tags take a 1px border
from their family (`status.<family>.border`); categories are neutral. Green does a job (the main
action, links, focus, active bars, state, map pins, selected states), never decoration: see
Foundations/Color. Three rules follow from it (FE-469): a hover or press tint is `bg.subtle`, never
mint (mint stays on a selected chip, row or tile); green 400 is a fill, so an active or selected
border, a connector and the spinner arc are `accent.active` (green 600) and the price on a white map
pin is green 800 (`#05683F`); and the mobile bottom nav's active tab is ink (`text.default`, 500)
with the others `text.subtle`, so the Post task button is its only green.

**Deprecated:** template blue `#1447E6` — never a primary CTA. Currently **0 usages** in `src/`.

### Page column

| Token | Value | Use |
| --- | --- | --- |
| `sizes.page` | `80rem` (Chakra `8xl`) | Default `<Container>` max width, the header's width (`PAGE_CONTAINER_MAX_W`). Every page's content container uses it (FE-453); full-width maps, bands and backgrounds stay edge to edge. |
| `PAGE_CONTAINER_MAX_W` | `'page'` | Box/Grid overlays that cannot be a `<Container>`. |
| `PAGE_GUTTER_X` | `'pageGutter'` | The page gutter, the same as `<Container>`'s (FE-737): 16 up to 360 wide, growing in a straight line to 32 at 1280 (16.5 at 390, 23 at 768, 27.5 at 1024), and never narrower than the notch beside it. |
| `sizes.pageColumn` | `45rem` (720px) | The readable column of a single-column page (`READABLE_COLUMN_MAX_W`). Left-aligned on the logo line, never centred. |
| `sizes.statusCard` | `28rem` (448px) | The one width of every centred card, the auth card and the status, gate and error cards (`STATUS_CARD_MAX_W`). |

Page shells use **`<PageContainer>`** (`@ui`), not a hand-built `<Container>` or `maxW` / `mx` / `px` on a Box. Do not invent `7xl` / `1200px` page widths.

### Page layout rules (FE-493)

The site header's content box in the page container defines the **logo line** (left) and the **menu line** (right). `logoLineLeft(vw)` and `menuLineRight(vw)` in `src/ui/PageContainer/pageMeasures.testing.ts` (test and story helpers only) give them (gutter plus half of what the window has beyond 80rem); the header is hidden below lg, but the gutter is the same, so a page starts where it would under the header.

| Rule | What | Component |
| --- | --- | --- |
| R1 | Every page's content sits in the page container: 80rem, the page gutter (16 to 32), centred. | `PageContainer` |
| R2 | The page header (Back, the title, a description) starts on the logo line and spans the full container, at every width. | `PageLayout` (`StickyHeader`) |
| R3 | Single-column pages (Account, Billing, settings-style pages) keep a 720 column, LEFT-aligned on the logo line. | `PageLayout width="column"`, or `PageLayoutBody` under a header the layout draws |
| R4 | Wide pages (Profile, My tasks, task detail, lists, Messages) fill the container, with an optional rail. | `PageLayout width="wide"` |
| R5 | Full-bleed elements (maps, bands, covers, page backgrounds) go edge to edge; their content sits in the container. | `PageBleed` |
| R6 | Centred cards (auth forms, auth status pages, status, gate and error cards) stay centred, all at one width. | `StatusCard` (28rem) |
| R7 | Messages: from lg the inbox and chat panel sits inside the container gutters. | `PageContainer gutters="lg"` |

- **`PageContainer`** is Chakra's `Container` with `PAGE_CONTAINER_MAX_W` and `PAGE_GUTTER_X` set. `gutters`: `all` (default), `lg` (none below lg, for an inbox or a map that runs edge to edge on phones), `none`. **`PageBleed`** is the full-bleed form: an outer box that takes the background, border or media, with a `PageContainer` inside for the content (`contentProps` styles that container: a flex row, a stacking order). Build a band this way, not as a `Box` with a background around a `PageContainer`: the footer, the site header, the flow header, the cookie banner and the landing bands do.
- **`PageLayout`** brings its own `PageContainer`: do not wrap it in one. `width="column"` (default) puts the body in a 45rem column on the logo line; `width="wide"` uses the whole container, and only a wide page takes a `sidebar` (the types forbid it on a column page): a rail on the right from lg, stacked under the body below it. `afterHeader` sits between the header and the body, in the column on a column page. `PageLayoutBody` is the part under the header on its own (same `width`, `afterHeader` and `sidebar`). **The settings home (FE-701)** uses both: `/profile`, `/account` and `/billing` share one header, drawn once by the `(dashboard)` layout through `DashboardPageLayout` (the brand wave, Back, "Settings" and `SettingsSections`, the row of links to the three), and each page draws only its `PageLayoutBody`. The links replace the page in the history and keep the scroll, so the header stays still and Back leaves Settings. A row of links under any title goes in `StickyHeader`'s `sections` slot.
- **`StatusCard`** is the card for status, gate and error screens: slots `back` (a way out, left-aligned above the title), `logo`, `icon` (with `tone`) or `code`, `title`, `body` and `children`, `actions`, `footer`. `fullPage` makes it the whole page (a `main` filling the viewport, as the root 404 does; `landmark={false}` makes that box a `div` when an app shell already provides the `main`, as `AccountAuthGate insideShell` does on My tasks); otherwise it is centred in the container of the page it is shown in. Width is 28rem (448): the width the status screens already had; the auth card was 416 (the shell's gutters took 32 out of the 448), so it moves to 448 when `AuthShell` puts its gutters outside the card. Spacing follows Foundations-Form-Spacing: header parts 20 apart, title to text 8, 24 to the actions, actions 8 apart. That 24 is 4px more than the old `StatusScreen` had (20 throughout), so the 404 and unsubscribe cards are 4px taller than before FE-493: a deliberate Form-Spacing alignment (FE-493). Give each action `size="form"`. `role="alert"` goes on the card (a `section`), never on a wrapper around a `fullPage` card (a live region must not contain the `main`); use it for an error the person did not ask for (the session error, the task load error, the component crash card and the root error screen). The component crash card is `fullPage`: the error boundary wraps the whole app, so when it trips the card is the page and its one `main`. The `back` slot owns its 44px target and the 24 above the title. The title is always the page's `h1`.
- **No shared rail layout.** The existing two-column layouts are not one layout: three have the rail on the right (the dashboard `1.85fr / minmax(280px, 1fr)`, the public profile `1fr / 340px` with a sticky rail, task detail `2fr / 1fr`), the rest have it on the left (My tasks 19rem, the step flows 280 to 320 plus an aside, Messages 360 with a border) or over a map (Search 460). No rule R1 to R7 unifies them, and one component would either move pixels or be a `Grid` with the ratio, side, gap and stickiness all passed in. The rail `PageLayout` draws is the dashboard's, and stays inside it.
- **Step flows** (`StepFlowLayout`: post a task, edit task, send a quote, leave a review, worker setup). The flow header sits in `PageContainer` (R1, R2): Close and the logo start on the logo line. Below lg a step is one column (R3): `StepFlowColumn` caps the heading, fields and the action bar (`StepFlowActions`, which sits in `StepFlowColumn` itself) at 45rem, LEFT-aligned on the logo line, with the page gutter (`STEP_FLOW_PX`). The step body (heading and form below lg, rail and panel from lg) is the page's one `main`; the header and banner sit outside it. The progress strip and the context region above it are bands that span the container (R5). From lg the stepper rail and the step panel fill the container; a rail + panel flow is not a single column, so R3 does not narrow it (Ryan confirmed on 5 Nov, audit W9). The post-a-task map step keeps its compact card; its content, the band's area chip and the search field sit on the page gutters (the search field was 12 on phones, now 16). The gates in front of a flow (verify email, send a quote) are the centred `StatusCard` (R6, 448).
- **Decisions (FE-493).** (1) The quote gate's "Back to task" is the first line of the centred card, left-aligned and 24 above the title (the `StatusCard` `back` slot), where it was above the form and where the app has it. (2) The admin notifications unavailable state shows its sentence once, as the header description (the body copy and its 520px width are gone; no wording changed). (3) The 4px on the status cards above. (4) The component crash card is a full-page card and its Try again is `size="form"` like every card action (it was a 36px button under a plain message before FE-493). (5) Left for FE-495: the `@deprecated` `Logo mobile` and `AccountMenuContent avatarUrl` props, the unused `useDrawerClose` and `useColorModeValue`, and the remaining duplicated route helpers. The search card strip over the map is inset by the page gutter: the cards snap centred in that window and the next one peeks in, so at 768 a card is 554 wide and the peek is 72; the edge fade runs over the 24px just inside the page gutters (the gutters themselves are fully transparent). Stories check the strip at 390, 768, 820 and 1023. On a phone the next card shows a 4px sliver in the right gutter (it starts at 386 of 390).
- Stories (`UI/PageContainer`, `UI/PageLayout`, `UI/StatusCard`) measure the logo line, the 720 column and the card width at 390, 820, 1024, 1366 and 1920 with play checks (`pageLines.testing.ts`).

- **Marketing and legal (FE-493).** The site headers (`src/ui/Header`, `MarketingHeader`) and the Footer sit in `PageContainer`; the header keeps its 1px border top and bottom only, so the logo and menu are exactly on the logo and menu lines (no 1px inset below 1282). `MarketingPageHeader` passes `contained` to `StickyHeader` (R2). `StickyHeader contained` is the one way to put the header in the page container: it takes the container measure, the gutters and the centring itself (task detail, the public profile and the marketing pages use it; a header inside a `PageContainer` leaves it out). The 1px hairlines at the left and right edge of the marketing header are gone, a side effect of the W12 fix (the logo and menu now sit exactly on the lines). Decided exceptions, unchanged: the landing hero stays centred (only the hero), and the marketing rails and section rules stay on the 80rem container box edge, 32px outside the logo and menu lines (FE-471 frame; the content inside sits on the lines). Stories check these at 390, 1024, 1366 and 1920 with `marketingLines.testing.ts`.

Marketing pages sit in the marketing frame (FE-471, `src/app/(marketing)/components/layout/MarketingFrame.tsx`):
a white page, from `lg` a 1px `border.default` rail down each side of this same page column, a full-width
1px rule between sections (`SectionRule`), a left-aligned section head with a green 600 icon and an
eyebrow (`SectionHead`), and section padding from `SECTION_PY` (56px on a phone, growing to 128px at 1280). Only the hero
and the closing call to action are centred. `/home`, `/pricing` and the legal pages (`/terms`,
`/privacy`, `/cookies`, `/help/safety`, one `LegalPageLayout`: rows with the heading beside the text in a
32em reading column) are in the frame so far (the marketing header is white on those routes,
`FRAMED_ROUTES`); a page whose sticky page header paints an opaque bar passes `railsZIndex` so the rails
run over it. One green fill per screen holds on marketing too: the header's Get started is secondary while the
page's own green action (the hero's Search, the closing Post a task, the paid plan's action; the button carries
`data-page-green-action`) is in view (`pageGreenWatch`), and the green one again when none is.

### Type / radius / shadow

- Fonts: Geist (`heading`, `body`, `display`) · Geist Mono (`mono`), loaded with `next/font` in
  `src/app/layout.tsx`; the variables sit on `<html>`, so the Chakra font tokens resolve (FE-468).
  Headings are weight 500 with tracking by size (the `Heading` recipe); prices, counts and other
  figures are 600 with tabular figures (`sdlFigure`); no 700 or 800 anywhere. The type roles
  (`display-2xl` to `mono-sm`, and `eyebrow` for uppercase labels) live in `sdlTypeScale`.
- Radii: `sm 6` · `md 8` (inputs, selects, text areas) · `lg 12` (cards, dialogs) · `xl 16` (panels, map cards, dropdown panels) · `2xl 20` (full-height brand panes only) · `full` (buttons, icon buttons, chips, tags, badges, search fields, map price pins).
- Shadows: SDL `e1`–`e5` (`src/theme/styles.ts` `sdlElevation`, two layers each). Card recipe (`sdlCard`):
  **rest `e1`** · **raised `e2`** · **map overlay `e3`**. Hairline `border.default` + rest
  shadow together (see Foundations/Elevation). `e3` and `e4` carry their own 1px ring, so a
  surface on them (menus, floating chrome, drawers) has no border of its own. Do not use raw
  `box-shadow` strings or the leftover Chakra `sm`/`md`/`card` aliases in feature code.
- Sections on phones and tablets (FE-312): `Card layout="section"` drops its frame below
  `lg` (1024px) and sits on the page, with a hairline between consecutive sections. Desktop
  keeps the card. Plain cards (list rows, map pins, popups, heroes) and interactive cards keep
  their frame. Pass `framed` to keep a section's box on every width, for example when it brings
  its own colour.

### Every width, short screens and touch (FE-737)

Every page works from 1920 down to 320 wide, on a phone held sideways (844 x 390) and at 400%
zoom. The decisions and their reasons are in the wiki (Foundations, Layout and Space). In code:

**Who asks for the width**

- **The window is asked by the page's frame only:** the header or the bottom bar (1024), page
  columns, marketing section grids, the footer. `lg:` props, `WEB_MQ` and `COMPACT_MQ`
  (`src/theme/breakpoints.ts`).
- **A card, a row, a form or a tile asks its own container,** because the same one sits in a page,
  a drawer, a dialog and a grid. The wrapper takes `containerType: 'inline-size'`; its children take
  `'@container (width < 22rem)'` in `css`.
- **The number is where the longest real words stop fitting,** measured, in rem, with a comment on
  what it was measured from. Never a device's width.
- **Four traps.** A box can't ask itself, so the container is always a wrapper. A container takes
  no width from its content, so never put one in a box that is as wide as its words (give it
  `w="full"`, or `flex={1} minW={0}`). Nothing `position: fixed` goes inside one. Chakra puts the
  rules in order of the length they name, not the order you wrote: of `(width < 22rem)` and
  `(width < 30rem)` the second comes last and wins. Where both set the same thing, write steps that
  don't overlap: `(width < 22rem)` and `(22rem <= width < 30rem)`.

**What grows with the window**

- `fluid(min, max)` (`src/theme/fluid.ts`) is a straight line from 360 to 1280, flat outside. It is
  for the page gutter, page, form and step titles, and marketing heads and sections. The larger end
  is at most 2.5 times the smaller one, or text could not reach 200% by zooming.
- Controls, card titles, icons, borders, radii and row heights keep one size.

**A phone's edges and its keyboard** (`src/theme/safeArea.ts`)

| You are building | Use |
| --- | --- |
| Something on the page gutter | `PAGE_GUTTER_X`. It already clears the notch. |
| Something as wide as the screen, off the gutter | `clearOfNotch('{spacing.4}')`. Never both. |
| A bar on the foot of the screen | `aboveHomeBar('{spacing.3}')` for its padding, `keyboardInset` for its `bottom` |
| A frame one screen tall that scrolls inside | `{...keyboardFrame}`: it ends where the keyboard starts |
| Something that goes while people type | `[WHILE_TYPING]: { display: 'none' }` in `css`, as the bottom bar and the cookie banner do |
| A dialog with fields | `Modal sheetOnPhones`: under 480 wide it rises from the foot. A short confirm leaves it out and stays in the middle. |
| Something for a short screen | `SHORT_MQ`, in CSS only. An Android phone with its keyboard open is a short screen too, so the field in use must not unmount. |

- A full-height screen is `100dvh` (the `screen` size token), never `100vh` alone.
- The top inset is for what covers the whole screen (drawers, dialogs, the photo viewer, the camera,
  log in). A page in a browser tab has none.

**Mouse and finger**

- `_hover` already asks for a mouse. In raw CSS, write `HOVER_MQ`. What a hover shows must also show
  on touch and on focus.
- A finger gets 44 by 44 on any touch screen (`TOUCH_MQ`). Grow the target, not the look: `Button`
  does it for its small sizes, and anything else drawn smaller takes `touchTargetCss` (a positioned
  control), `hitAreaOverlayCss` (a filled one) or `hitAreaGrowth` (a line of text). Where that would
  cover the control beside it (the date picker's days and times, a list of links), draw it 44 tall on
  touch, or give the rows more room.
- Never tell a phone from the browser's name, or from the window's width in JS.

**Checking it:** 320, 360, 390, 430, 768, 820, 1024, 1180, 1280, 1440, 1920, 844 x 390, and 200% and
400% zoom at 1280, with the longest real names, addresses and prices.

### Lists, motion and touch (FE-745)

What moves and why is in the wiki (Foundations, Elevation and Motion). In code:

**Motion**

- Keyframes are written in the theme (`src/theme/chakraSystem.ts`), never in a component's `css`:
  Chakra empties them there and nothing moves. `src/theme/keyframes.test.ts` fails on one.
- A part already placed with `transform` animates `translate` or `scale`, or the animation throws its
  place away.
- A sheet closed without a drag leaves on the moderate accelerate tween; the spring is only for a
  finger. With reduced motion a sheet or a menu fades over `duration.base` and does not move. A story
  waits for it to finish before it measures or looks.
- A dialog that a menu row opens may live in that row: `Dropdown` keeps its hidden panel until the
  dialog has gone. Don't add a second way round it.
- A thread's arrival plays from `lg` only, and that is decided once, when it opens, so that resizing
  the window never plays it again.
- On a phone a pushed screen covers the bottom bar in the same slide. The bar stays mounted, inert and
  hidden, and the screen under it keeps the bar's room itself, so neither changes height.
- To cut something away in step with a moving pane, move a box that clips and its content in opposite
  directions with `transform`. `clip-path` is drawn a frame or two behind.

**Lists**

- A timeline follows a new item only after your own send, or for a reader already at the end.
  Otherwise it stays where it is and offers "New message" over its foot.
- Rows from an Apollo `fetchMore` are not there one frame later. Wait for the rows, then restore the
  place.
- A list keeps its rows while newer ones load: `previousData` only while loading, `aria-busy`, and the
  thin `RefreshingBar`. Grey rows are for the first load.
- A new search, filter or area starts at the top once its results are in. Load more keeps the place.
- What a list found is said by one polite live region that is always mounted, empty while it loads, and
  only once the search or filter has settled.
- Rows travel (`useReorderTravel`) only when the same items change order, never for a search or a
  filter. A travelling row is opaque, so no text shows through text.
- A placeholder is as tall as what takes its place. When that depends on data, work it out from what
  the list already knows (`getPendingPin`).
- A task card's title takes one line, and two on a narrow card (`TASK_CARD_NARROW`, a text column
  under 17rem). A home card keeps one height either way.
- Shares of a whole are one thin bar each under its name, with the count and the percent in text.
  Never a pie told apart by shade.

**Touch and keyboard**

- On touch, a control that can't be seen takes no taps, and a press does not bring it in under the
  finger. It shows when its item is picked or has keyboard focus.
- Where the main pointer is a finger (`FINGER_MQ`), Enter in a chat box
  starts a new line, and Send does not take focus from the box, so the keyboard stays open.
- A press that removes its own control keeps the focus beside it: `removeKeepingFocus`
  (`src/utils/focusAfterRemoval.ts`) goes to the next one, the one before, then the add control. After a tap
  it never goes to a text field, which would open the keyboard. "Show all" moves it to the first new row.
- A map that is one part of a page takes two fingers where the main pointer is a finger
  (`FINGER_MQ`), so one finger scrolls past it. Its hints come from `useMapGestureLocale`.
- A list of choices that reloads or leaves the page moves focus with the arrow keys and picks only on
  Enter, Space or a click.
- When one pane takes another's place on a phone, focus goes to its Back, and on Back to the row it came
  from, with `preventScroll` and no ring for a finger or a mouse.

---

## 2. Shells (route group → chrome)

Routes are already grouped by Next.js route groups, which align to shells:

| Route group | Shell | Chrome |
| --- | --- | --- |
| `src/app/(marketing)` — `/`, `/pricing` (`/about` redirects to the company site) | Marketing | Header only, footer; no sidebar/dock |
| `src/app/(auth)`: `/login`, `/register`, verify | Marketing (auth) | Logo row with a back arrow (Log in only when something is behind it), centered card, legal links |
| `src/app/(task)` — `/search`, `/tasks` (My Tasks hub), `/tasks/[slug]` | Discovery / My Tasks / Task detail | Map browse on `/search`; hub list on `/tasks`; mobile bottom dock (4); detail = header + quote sidebar |
| `src/app/(stepflow)` — `/tasks/create`, `/tasks/[slug]/quote`, `/tasks/[slug]/review`, `/worker/setup` | StepFlow | Own route-group `layout.tsx`, no app `Header` / `Dock` (FE-78). Every flow uses `StepFlowHeader`; quote, review, edit and worker setup (six screens, the standard phone body, FE-296) use `StepFlowLayout`; create uses its map variant `CreateTaskMapLayout` (full-screen map, then the band) with the same heading, progress and action bar (FE-295) |
| `src/app/(dashboard)`: `/profile`, `/account`, `/billing` | Settings | App header, no bottom nav; the page header (FE-458, below): h1 = menu label, Back at every width |
| `src/app/(worker)`: `/workers` (and the `/workers/[id]` redirect to `/profile/[userId]`) | App | Header chrome; below lg no bottom nav and a back arrow over the map (setup lives under `(stepflow)`) |

**Active-nav rule:** active state uses green accent; icon + label aligned.

**Nav-page rule (FE-445):** below lg the bottom nav shows on its own pages only: Search, My tasks and Messages. Every other page has a back arrow (Close on a step flow) and no bottom nav (`shouldHideMobileNav`). The public pages (Pricing, Terms, Privacy, Cookies, Safety) keep the website header, and the page header's bar carries their back arrow. Back goes to the page before, or with nothing behind it to Search signed in and the home page for a visitor (`useGoBack`).

### Page header (FE-458)

One header for Account, Plan & billing, Pricing, Terms, Privacy, Cookies, Safety, Profile, task details and a public profile: `StickyHeader` (`@ui`), which wraps the page. The same numbers drive the app's header (FE-459); they live in `src/ui/StickyHeader/headerCollapse.ts`.

- **Bar:** one 56px row that sticks to the top of the page (`stickyTop` under the marketing header; the app shell's pane is already under the app header). Its row lines up with the page's column and gutter, its fill is the page's own colour, with no rule or shadow. Back is on the left at every width (a 44px box, the 24px glyph on the content's left edge; over a map or cover see below); a page's own icon button goes on the right (`option`, such as the task options). Labelled buttons stay in the page.
- **Big title:** under the bar, 28px on a phone growing to 34px at 1280 (FE-737; a task's title is 24 at every width), 500, -0.03em, line height 1.2, the page's one h1, 8px under the bar, then the description. As the page scrolls it moves up and shrinks to 18px beside Back over 48px of scroll, and over the last quarter cross-fades into the bar's one-line copy (18px, 500, -0.01em, ellipsis, hidden from screen readers). Scrolling back up reverses it; with `prefers-reduced-motion` nothing interpolates and the copy shows at once 48px in.
- **Over a map or cover (`overMedia`: task details, a public profile, its loading state):** the bar floats over it with Back and the option button as frosted round chips (`HEADER_OVERLAY_BUTTON`), transparent until the title reaches it, then fading to the page colour. The chips sit inside the margin: Back's 44px chip runs from the content's left edge, the option chip ends on its right edge, so nothing sticks out past the content or the card. The bar's copy then starts at content left + 52 (the chip and 8px) and ends 8px before the option chip (content right - 52, or on the content's right edge with no option), and the title collapses to that x; a plain bar keeps the glyph on the edge and the copy at content left + 40. The title rests lower, under the map or cover: the page renders it with `StickyHeaderTitle`, and the header finds it.
- **Long task titles (task details only):** the big title shows at most 3 lines and ends with an ellipsis. A title that is longer is a toggle (click, Enter or Space, `aria-expanded`) that shows the whole title and folds it back; a short one is plain text. The h1 always holds the whole title (it is still the one h1), the title moving into the bar follows what is shown, and the bar's copy is one line with an ellipsis either way. Opening it pushes the content below down. `StickyHeader` takes `titleMaxLines`; task details passes `TASK_TITLE_MAX_LINES`.
- **Tab and reading order:** follows the bar's row: Back, the option button (when the page has one), then the page, big title first. The bar's one-line copy is hidden from screen readers.


---

## 3. Primitive inventory (`src/ui`) + shell

Pages import primitives from `@ui` (barrel auto-generated — `bun run exports-gen`).
**App shell** (`Header`, `Dock`) also lives under **`src/ui`** with colocated `i11n.json` — see [Coding Guidebook](./coding-guidebook.md) §2.

| Layer | Modules | Story title |
| --- | --- | --- |
| `@ui` controls | Button, Input, Textarea, Select, PhoneInput, OtpInput, FormField, RadioButton, Slider, IconButton | `UI/*` |
| `@ui` display | Card, Badge, Avatar, Thumbnail, Rating, DetailRow, InfoBar, Toast, ProgressBar, Stepper, Tabs, ScheduleChip, SpotIllustration, MapCard, ImageGallery, Logo, Link | `UI/*` |
| `@ui` layout | Drawer, Dropdown, Modal, MobileCarousel, StepFlowLayout, PageContainer, PageLayout, StatusCard | `UI/*` |
| `@ui` shell | Header, Footer, MobileBottomNav | `Shell/*` |
| `@ui` presentational + adapter | LanguageSwitcher (`src/ui`) + connected `src/i18n/LanguageSwitcher.tsx` | `ui/LanguageSwitcher` |

**Not in `@ui` (by design)**

- Marketplace EmptyState — compose `SpotIllustration` + copy/CTA in the feature.
- Task status pills — feature adapter (`TaskStatusPill`) over `Badge`.
- Current-user avatar — `MeAvatar` adapter over `Avatar` (`srcCandidates` / icon fallback).

Docs foundations: `src/ui/_foundations/*` (Color, Typography, …).

---

## 4. Violations found (Phase 0 audit)

| Severity | Finding | Location | Status |
| --- | --- | --- | --- |
| High | Brand green ramp in `brand.ts` diverged from Chakra (`#00AB63` as primary) | `src/theme/brand.ts` | ✅ Fixed — ramp now mirrors Chakra, primary `#00DC82` |
| Med | Hardcoded `#00AB63` in map pin/route/static-image | `taskMap/pin`, `navRoute.ts`, `mapboxStaticImageUrl.ts`, `TaskLocationMapPicker.tsx` | ✅ Fixed — routed through `BRAND_MAP_*` constants (visible: pins now brighter spec green) |
| Low | Ad-hoc hex gradients in marketing hero | `src/app/(marketing)/page.tsx:465,608` | Open — marketing decorative; tokenize later |
| Low | Direct `@chakra-ui/react` primitive import | `(stepflow)/worker/setup/components/WorkerSetupHeader.tsx` | ✅ Gone — every flow uses `@ui` `StepFlowHeader` (FE-296) |
| Info | Shared Empty primitive intentionally not in `@ui` | features compose `SpotIllustration` | ✅ By design — see Coding Guidebook |
| Info | Toast exists in `@ui` | `src/ui/Toast` | ✅ |

No primary blue CTAs found. ~15 ad-hoc hex values total across `src/app/**` (mostly map/marketing decorative).

---

## 5. Migration checklist (priority order)

- [ ] **Auth** — `/login`, `/register`, verify banners → primitives + Alert
- [ ] **Discovery** — `/tasks` browse, filters, task cards, map chrome
- [ ] **Task detail** — `/tasks/[slug]`, quote sidebar, CTAs
- [ ] **Worker** — setup, billing, `/pricing`
- [ ] **Customer** — `/tasks` hub, post-task flow
- [ ] **Legal** — `/privacy`, `/terms`, `/cookies` (FE-65) — prose layout + footer

Per route: replace inline UI with primitives → confirm correct shell → remove dead CSS.

## 6. Do / Don't

- ✅ Dark ink text on green. ❌ White text on green.
- ✅ Green for action/quotes/money/map pins. ❌ Green for large background fills.
- ✅ One card recipe sitewide (`lg` + hairline + `e1`/`e2`/`e3`). ❌ Ad-hoc `2xl` cards or raw shadows.
- ✅ Tokens via `@ui` primitives / Chakra tokens. ❌ Inline `style`/hardcoded hex in pages.
- ✅ Motion 150–200ms, respect `prefers-reduced-motion`. ❌ `#1447E6` as a primary CTA.
- ✅ Keyframes in the theme (`chakraSystem.ts`, `keyframes`). ❌ `@keyframes` in a component's `css`: Chakra
  empties it, without an error, and nothing moves.
- ✅ 44px to tap on any touch screen, even when the control looks smaller; visible focus rings.
- ✅ A card asks its container how wide it is. ❌ `md:` or `@media` inside a card, a row or a form.
