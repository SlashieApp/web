# Slashie Web — Coding Guidebook

**Audience:** engineers and AI agents working on `slashie-web`
**Status:** current conventions (App Router + SDL redesign)
**Last updated:** 2026-09-19
**Companion docs:** [UI Consistency](./ui-consistency.md) · [SDL Token Migration](./sdl-token-migration.md) · [AGENTS.md](../AGENTS.md)

This guidebook is the engineering wiki source of truth for **how we structure code**. Visual brand tokens and marketplace UX language live in the design skills / UI consistency doc; this book covers **architecture, layering, data flow, and Storybook**.

---

## 1. Stack at a glance

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router |
| Package manager | **Bun** (`bun install`, `bun run …`) |
| UI base | Chakra UI 3 + Slashie SDL semantic tokens |
| Primitives + shell chrome | `src/ui/<Name>/` → import `@ui` / `@/ui/<Name>` |
| Copy (i11n) | Colocated `i11n.json` + `useI11n(bag)` |
| Data | External GraphQL + Apollo Client |
| Forms | Zod + react-hook-form + `zodResolver` |
| Lint / format | Biome (`bun run lint` writes fixes) |
| Stories | Storybook 10 (`@storybook/nextjs-vite`) |

---

## 2. Layer model (strict dependency direction)

```text
page.tsx
  → feature sections (src/app/**/components)
    → shared UI (src/ui / @ui) — primitives + shell chrome
      → design tokens (src/theme)
```

**Never import upward** from primitives into features. Inside `src/ui/**`, import siblings **relatively** (not `@ui`) to avoid barrel cycles.

| Layer | Path | May import | Must not |
| --- | --- | --- | --- |
| **Primitives** | `src/ui/<Name>/` (most folders) | `src/theme`, Chakra, React, sibling UI via **relative** imports | Apollo hooks, `useUserStore`, pathname chrome (unless a thin adapter lives outside `src/ui`) |
| **Shell chrome** | `src/ui/Header`, `src/ui/Dock` | App stores/hooks, Apollo, routes; sibling UI via relative imports | A separate `src/components` tree |
| **Feature** | `src/app/(…)/…` | `@ui`, `@/ui/<Name>`, colocated helpers/context/graphql | Duplicate primitive markup; put atoms in `@ui` |
| **page.tsx** | route entry | Feature sections + data hooks | Large inline card/entity trees; pass-through `PageContent` |

### Folder shape (`src/ui/<Name>/`)

```text
src/ui/<Name>/
  <Name>.tsx
  i11n.json           # when the module owns copy
  <Name>.stories.tsx  # title: ui/<Name>
  index.ts
  # optional concern subfolders (e.g. Header/account/, Header/notifications/)
```

### What belongs in `src/ui`

**Primitives** — universal atoms/molecules reusable on **any** route:

- Controls: `Button`, `Input`, `Textarea`, `Select`, `PhoneInput`, `OtpInput`, `FormField`, `RadioButton`, `Slider`, `IconButton`
- Display: `Card`, `Badge`, `Avatar`, `Thumbnail`, `Rating`, `DetailRow`, `InfoBar`, `Toast`, `ProgressBar`, `Stepper`, `Tabs`, `ScheduleChip`, `SpotIllustration`, `MapCard`, `ImageGallery`, `Logo`, `Link`
- Layout primitives: `Drawer`, `Dropdown`, `Modal`, `MobileCarousel`, `StepFlowLayout`, `Footer`
- Presentational switchers: `LanguageSwitcher` (connected adapter in `src/i18n/LanguageSwitcher.tsx`)

**Shell chrome** (app-aware, still under `src/ui`):

- `Header` (+ account menu, notifications drawer) — `src/ui/Header/`
- `Dock` — `src/ui/Dock/`

Stories for both: `ui/<Name>`. There is **no** separate `src/components` chrome tree.

**Rules**

- Primitives: presentational only — **no Apollo**, no `useUserStore` (except thin **adapters** outside `src/ui`).
- Shell chrome may read Me / notifications / routes.
- No marketplace-specific defaults on primitives (e.g. no “quotes empty state” component with hardcoded art). Prefer `SpotIllustration` + local composition.
- Domain status chips (e.g. task `OPEN` / `AWARDED`) live next to the feature (`TaskStatusPill`), composing `Badge`.
- Extend existing primitives with optional props before forking.
- Colocate copy in `i11n.json` next to the owner; use `useI11n(bag)` (see §18 and Cursor rule **`i11n-colocation`**).

### What belongs in `src/app`

Route-owned screens, sections, mappers, GraphQL, segment providers. Thin adapters that read Me/store and pass props into `@ui` (e.g. `MeAvatar` → `Avatar` with `srcCandidates`).

---

## 3. Route colocation (reference: `(task)`)

Mirror **`src/app/(task)/`**. Paths are the search index: viewport, kind, and visual state must be findable from the folder (and from props for states).

### Searchable axes

```text
viewport   (web)     = desktop / split ≥1024px (`lg`, `WEB_MIN_PX`)
           (mobile)  = phone + tablet compact <1024px
           no group  = shared / one responsive tree (e.g. TaskDetailView)

kind       layout/     shells, grids, page chrome
           ui/         cards, panels, controls the user sees
           analytics/  ViewCapture, impression, trackers

state      same file   loading / skeleton / empty via props — not sibling files
```

Tablet (768–1023px) uses the **compact** `(mobile)` shell. Map overlay/offset may differ; do not add a `(tablet)` layout tree. The compact-vs-web split is `src/theme/breakpoints.ts` (`WEB_MIN_PX` / `WEB_MQ`) — do not hardcode `62em` or `992px`. That split is for the page's frame. A card, a row or a form asks its own container instead: see [UI Consistency](./ui-consistency.md), "Every width, short screens and touch".

**How to find things**

- Desktop-only: `rg --files | rg '/\(web\)/'`
- Compact-only: `rg --files | rg '/\(mobile\)/'`
- Layout: `rg --files | rg '/layout/'`
- Feature UI: `rg --files | rg '/ui/'` (plus `src/ui/<Name>/` for primitives)
- Analytics: `rg --files | rg '/analytics/'` and `src/utils/analytics/`
- Shared responsive: files **not** under `(web)` or `(mobile)`

| Path | Role |
| --- | --- |
| `page.tsx` | Orchestration map: gates, data, providers, lifecycle, section order |
| `layout.tsx` | Optional; holds `generateMetadata` when `page.tsx` is `'use client'` |
| `components/` | Screen orchestrator + colocated story at the route root when useful |
| `components/(web)/layout/` | Desktop / split-only shells |
| `components/(mobile)/layout/` | Compact-only shells (carousel, drawers) |
| `components/ui/` | Shared cards / panels (all visual states in one file) |
| `components/analytics/` | ViewCapture, impression, trackers (import `@/utils/analytics`) |
| `components/layout/` | Shared layout chrome (no viewport group) |
| `context/` | Segment providers / hooks |
| `helpers/` | Pure mappers and types — no JSX, no `capture()` |
| `graphql/` | One operation per `.gql` file, beside owning `page.tsx` |
| `i11n.json` | Route/segment copy bag when the screen owns strings |

**Do not** duplicate the same markup under both `(web)` and `(mobile)` — lift shared UI to `components/ui/` or another shared concern folder.

**Do not** leave a flat dump of many unrelated `.tsx` files at the components root when they cluster by kind.

**Do not** split loading/empty into a sibling `*Skeleton.tsx` when it is 1:1 with one card — use `<TaskCard loading />` (or `empty`) in the same file. Shared multi-consumer skeletons (e.g. a profile `loading.tsx` used by several sections) may stay shared.

Nested routes (`tasks/create`, `tasks/[slug]/edit`) own their own `page.tsx` + colocated folders.

Example (task browse):

```text
src/app/(task)/
  search/components/
    SearchScreen.tsx
    layout/SearchLayouts.tsx
    analytics/
  components/
    (web)/layout/
    (mobile)/layout/
    ui/TaskCard.tsx
    ui/TaskCard.stories.tsx
    analytics/
```

Example (dashboard shared chrome):

```text
src/app/(dashboard)/components/
  layout/          # DashboardShell, section nav, …
  account/
  inbox/
  membership/
  verification/
  index.ts
```

Example (profile):

```text
src/app/(dashboard)/profile/components/
  ProfileScreen.tsx
  ProfileScreen.stories.tsx
  hero/
  cards/
  edit/
```

---

## 4. `page.tsx` contract

A reader should understand the page **without spelunking**:

1. Auth / permission gates
2. Data sources (queries / mutations) and what each powers
3. Loading / error / empty / success branches
4. Providers / store boundaries for this page
5. Section composition order
6. Page-level handlers (nav, top-level mutations) delegated into sections

**Do**

- Put the route body and orchestration in **`page.tsx`** (mark `'use client'` when hooks are needed).
- Compose named sections from `./components/`.
- Wire lifecycle explicitly.
- When the page is a client component, put `generateMetadata` in a colocated **`layout.tsx`** that returns `children` (Next.js cannot combine those in one file).

**Don’t**

- Create `PageContent.tsx` / `*Page.tsx` / pass-through `*PageLayout` whose only job is relocating the whole tree so `page.tsx` can re-export it.
- Inline entity/card JSX that belongs in a section or entity component.
- Bury critical fetch/state only in deep leaves with no page-level visibility.

Reference shape: `(dashboard)/dashboard/page.tsx`, `(task)/tasks/page.tsx`, `(task)/search/page.tsx`.

---

## 5. State ownership

| Scope | Where |
| --- | --- |
| Shared across the segment / page | `context/` or existing Zustand (`(auth)/store/user`) |
| Section-local UI (tabs, drawer open, selected row) | Inside that section |
| Ephemeral control state | Leaf control |
| Permissions / redaction | Derived once in section or `helpers/` mapper → props |

- Leaves may call segment hooks where they render; avoid shell-only prop drilling of the same context values.
- No “god context” spanning unrelated routes.
- Prefer existing Me / membership patterns over new global stores.

---

## 6. Data lifecycle (every page / section)

Make these states first-class and consistent:

| State | UX |
| --- | --- |
| **loading** | Skeleton / reserved layout (no blank freeze); `aria-busy` where useful |
| **error** | Message + recovery (retry / navigate); `role="alert"` when appropriate |
| **empty** | Helpful copy + next action (compose `SpotIllustration` + CTA locally) |
| **success** | Real content |

**When a request fails (FE-746)**

- Nobody is sent to another page or signed out because the connection dropped. The page stays, says what it could not load, and its Try again asks for exactly that.
- "Not found", "nothing here" and "create your profile" are only for an answer that says so. With no answer, say it couldn’t load.
- A poll or a refresh in the background that fails keeps what is on screen: show the failure only when there is no data.
- Something lost with the connection that no Try again asks for is loaded again with `whenApiAnswers` (`src/utils/apolloClient.ts`).
- A new loading state needs its own way out: ask what it shows when the answer never comes.

**Mapping:** GraphQL documents → minimal UI data slices in `helpers/` — not inside presentational cards.

**Entities / cards:** Presentational. No Apollo. No `pathname` branching for badges/actions. One component per domain entity with `view` / `state` props — not route forks (`TaskCardBrowse` + `TaskCardOwner` forbidden).

---

## 7. Feature section pattern

Every feature section should follow the same shape:

1. Typed props / hooks at top
2. Data read + mapping
3. Explicit lifecycle branch (`loading` \| `error` \| `empty` \| `ready`)
4. Compose entities + `@ui` primitives
5. Callbacks for actions; no hidden side effects in render
6. Accessibility: labels, focus rings, ≥44px targets, status not by color alone

---

## 8. GraphQL

- Colocate `.gql` beside the owning `page.tsx` (`graphql/` subfolder). One operation per file.
- Shared/global ops (e.g. `Me`) may live under `src/graphql/`.
- A query asks for the `id` of whatever has one: `me`, its `worker`, a task's `quotes`
  (`src/graphql/asksForIds.test.ts`). Apollo keeps the thing under it. Without it the answer replaces what every other
  query had of it in memory, and Back shows an empty list until the API has answered again (FE-746).
- A part that has no `id` and is asked for with different fields in different places (`Profile`, `TaskLocation`, …) gets
  `{ merge: true }` in `src/utils/apolloClient.ts`, for the same reason.
- Run `bun run codegen` after operation changes (needs `.env` schema access).
- Do not commit `.codegen/**` or a local `schema.graphql`.
- See Cursor rules: `graphql-route-colocation`, `graphql-codegen`.

---

## 9. Forms

Multi-field submit forms: **Zod schema** colocated with the route + **react-hook-form** + **`zodResolver`**. Prefer `z.string().trim()`, `z.nativeEnum` for codegen enums, and `.superRefine` for cross-field rules. Tiny single controls may stay local.

**While it is being sent, and when it fails (FE-748)**

- The button that was pressed takes `loading`. It keeps its colour, width, name and focus, and ignores presses; it is `aria-disabled`, not `disabled`, so a test asks for that. Keep it busy until the next page is there, not only until the answer.
- A failed action is said once, beside the button that was pressed: a `Modal`'s `error` (held by `useDialogError`), or the first line of a form's pinned bar (`errorLineProps`). Never on the page behind it as well. It becomes a pop-up only when that place is gone.
- A press that finds a wrong field starts nothing, so the last reason goes: `handleSubmit(send, failure.clear)`.
- After a failed check, focus goes to the first wrong field of the form that was sent, with its error in view: `focusFirstInvalid(form)` from `@/ui/Modal/focusFirstInvalid`. In a field of several parts it goes to the wrong one, or to the group, never to a button that removes something. react-hook-form's own `shouldFocusError` goes by the order fields register in: turn it off in a form with a field that isn't a plain input. A control that takes the focus another way calls `showFieldMessage(control)`: on a small phone the error can be behind the buttons.
- A field that acts on Enter asks `isComposing(event)` first: in a Chinese or Japanese keyboard that Enter picks a word.
- What is pasted or dropped into the rich text box goes through `insertFromClipboard`, never `innerHTML`: it shows what
  will be saved, runs nothing, and one Undo takes it back. Lines pasted into a list become its items.
- Pop-ups (`showAppToast`) last 5 seconds for a success and 8 or more for a warning or an error. The same message again replaces the old one, and three show at most. One with an `action` that matters stays until it is closed.

---

## 10. Navigation & links

In-app routes: use **`@ui` `Link`**. It prefixes internal string `href`s with the active locale — pass **bare paths** (`href="/tasks"`).

```tsx
import { Button, Link } from '@ui'

<Link href="/tasks">Browse tasks</Link>

<Button asChild size="sm">
  <Link href="/tasks/create">Post a task</Link>
</Button>
```

- Do **not** wrap Link / IconButton nav hrefs with `useLocalizedHref()` — localization lives inside `@ui` Link.
- Keep `useLocalizedHref()` only for `router.push`, `window.location`, or non-Link APIs.
- No bare `<a>` for internal routes; no `legacyBehavior` / `passHref`.

**Back (FE-746)**

- A page people come back to keeps its place with `usePlaceMemory({ ready, failed })`: the ref goes on an element inside
  the pane that scrolls, `ready` is true once the rows are drawn, and `failed` while a card or a line says they couldn't
  load. A page made of several lists is ready when none is still to come, and failed while one is missing (My tasks):
  rows that come later push the place away. What says it failed is a `role="alert"`, also when it stands in for the whole
  page (the account couldn't load): Try again in it still leads back to the place, and a press or a key anywhere else
  ends it (not Tab, or a key only held down). A page's own Back that pushes an address calls `markBack(href)` first. Any
  other arrival starts at the top.
- What was opened on the page and changes its height is kept with the places, or the place means nothing: Past in My
  tasks, as `savePlace('/tasks#past', 1)`.
- A list that keeps its rows while the next ones load takes them from `useShownData(result)`, never from `previousData`
  itself: once a search has failed, the rows from before it don't come back, not even while it is tried again.
- `isGoingBack()` is right from the first render in the browser, but the server can't know it: use it only for something
  the first HTML doesn't show, such as which card is picked once the results are in.
- A pick, like a place, moves a list once. Don't scroll to it from a render or a ref that runs each time the list draws.
- What narrows a list (words, filters, dates) is in the address, and the screen opens on the address itself
  (`useSearchParams`), not on a prop the server page read. The browser's Back draws the page as it first came, so a prop
  is out of date by then.
- What is kept for the open tab is cleared in `clearSessionCache` when the person logs out.

---

## 11. React effects

Do **not** introduce `useEffect` by default. Prefer event-driven `useCallback` and explicit calls. For mount setup, use callback refs. Keep side effects next to the triggering action (handlers, mutation callbacks).

---

## 12. Storybook (grouped by product area, FE-275)

| Source | Title |
| --- | --- |
| `src/ui/<Name>/` | `UI/<Name>` (more components in the folder: `UI/<Name>/<Component>`) |
| `src/ui/Header`, `Footer`, `MobileBottomNav`, `AppShell`; root app chrome (`src/app/*.tsx`) | `Shell/<Name>` |
| `src/app/(task)/tasks/[slug]/components/<section>/` | `Task detail/<Section>/<Component>` (Summary, Layout, Overview, Quotes, Analytics, Parts = `ui`); page stories `Task detail/Page` |
| `src/app/(task)/search/` | `Search/<Component>` |
| `src/app/(task)/components/` | `Tasks/<Component>` |
| `src/app/(task)/tasks/components/` | `My tasks/<Component>` |
| `src/app/(task)/tasks/[slug]/edit/` | `Edit task/<Component>` |
| `src/app/(stepflow)/tasks/create/` | `Create task/<Component>` |
| `src/app/(stepflow)/tasks/[slug]/quote/` | `Quote flow/<Component>` |
| `src/app/(stepflow)/tasks/[slug]/review/` | `Review flow/<Component>` |
| `src/app/(stepflow)/worker/setup/` | `Worker setup/<Component>` |
| `src/app/(worker)/workers/` | `Workers/<Component>` |
| `src/app/(dashboard)/<section>/` | `Dashboard/<Section>/<Component>` (Account, Billing, Profile, Shared) |
| `src/app/(messages)/` | `Messages/<Component>` |
| `src/content/askAi/` | `Ask AI/<Component>` |
| `src/app/(auth)/` | `Auth/<Component>` |
| `src/app/(presence)/` | `Public profile/<Component>` |
| `src/app/(marketing)/` | `Marketing/Layout/*`, `Marketing/Landing/*`, `Marketing/Pricing/*`, `Marketing/About/*` |

- Colocate `<Component>.stories.tsx` next to every component that renders visible UI.
- One named story per situation the component can be in (data states, viewer roles, loading / empty / error, open / closed, phone vs desktop), each with a one-line JSDoc saying which situation it shows. Phone layouts: `globals: { viewport: { value: 'mobile1' } }`.
- No stories for hooks, providers, GraphQL, analytics view capture, trackers, URL sync, or anything else that renders nothing visible.
- Components that read a route context get a story-only decorator that seeds the real provider with fixtures and a story-only Apollo client (a link that never resolves, plus a seeded cache), e.g. `withTaskDetailStory` in `src/app/(task)/tasks/[slug]/helpers/`. Stories must never reach the network (`.env` points at production).
- A story's sample answer goes through `answerAsAsked(query, answer)` (`src/graphql/answerAsAsked.testing.ts`; `withSession` does it for `responses`): it sends only the fields the query asks for, as the API does. A sample with an `id` nobody asked for hides that Apollo can't keep the real one in memory.
- Story tests: `npx vitest run --project storybook [paths]` renders every story and runs play functions (e.g. `UI/Dropdown` "Mobile Item Opens Dialog").
- The sidebar order lives in `.storybook/preview.tsx` (`storySort`); add new areas there.
- Don't add non-story helper files under auto-generated barrel folders (`src/ui`, `src/app/(task)/components`); keep `src/ui` story helpers inside the story file.
- Inside `src/ui/**`, import siblings relatively, not through the `@ui` barrel.
- Dual theme: semantic tokens only; no hardcoded dark canvas wrappers.
- Tests live in the **same folder** as the source they test (`TaskCard.test.ts` next to `TaskCard.tsx`).

---

## 13. Design & accessibility bar

When touching UI:

- Semantic SDL tokens only (no raw hex in components).
- Dark ink on green CTAs — never white on green.
- One primary CTA per focused region.
- Visible `:focus-visible`; keyboard order matches visual order.
- Touch targets 44×44 on any touch screen. Grow the target, not the look, unless it would cover the control beside it.
- Works from 320 to 1920 wide, on a phone held sideways and at 400% zoom, with long real words. Nothing pinned sits under the notch, the home bar or the keyboard.
- SVG icons only (no emoji-as-icon).
- Async > ~300ms → skeleton/progress; the pressed button takes `loading` (§9).
- Status never by color alone (dot + label, icon + text, etc.).

Details: [UI Consistency](./ui-consistency.md), `.cursor/skills/slashie-design`.

---

## 14. Tooling checklist

```bash
bun install
bun run exports-gen   # after adds/moves under registered barrels (src/ui, …)
bun run codegen       # after .gql changes
bun run lint          # Biome --write
bun run test:unit
bun run storybook     # port 6006
npx vitest run --project storybook   # render every story as a test
npx vitest run --project browser     # *.browser.test.ts in real Chromium
bun run dev           # runs exports-gen then Next on 3000
```

Registered barrels: `EXPORT_CONFIGS` in `scripts/generate-exports.ts`. Do not hand-edit auto-generated `index.ts` files. `exports-gen` prints a one-line summary when barrels change.

---

## 15. Anti-patterns (eliminate on touch)

- `page.tsx` that only renders `<PageContent />` / pass-through `*Page`
- Inline entity/card JSX in fat `page.tsx` files
- Feature UI far from its owning route
- Flat dump of unrelated files in `components/` when `layout/` / `ui/` / `analytics/` fit
- Sibling `*Skeleton.tsx` for a 1:1 card state (use a `loading` prop)
- Duplicate `(web)` / `(mobile)` markup that should be shared
- Full GraphQL types passed deep into presentational components
- `if (pathname…)` inside **primitives** for chrome/actions
- Prop-drilling context through shells instead of leaf hooks
- Multiple competing state patterns on one page
- Silent empty/error; layout-shifting loaders
- New abstractions with a single caller (YAGNI)
- A window breakpoint (`md:`, `@media`) inside a card, a row or a form: ask the container
- Telling a phone from the user agent or from `innerWidth`
- Marketplace EmptyState / TaskStatusPill living in primitives (compose in features)
- Route-forked cards (`TaskCardBrowse` + `TaskCardOwner`)
- Mega-global i11n dictionaries / thin `useFooI11n` wrappers
- Wrapping every Link href with `useLocalizedHref` (Link already localizes)
- Separate `src/components` tree for Header/Dock

---

## 16. PR acceptance (structural cleanup)

- [ ] Colocated `components/` (and `context/` / `helpers/` / `graphql/` / `i11n.json` when needed) next to `page.tsx`
- [ ] `page.tsx` shows gates → data → providers → lifecycle → sections (no `PageContent` pass-through)
- [ ] Client `page.tsx` + metadata → colocated `layout.tsx` with `generateMetadata`
- [ ] Shared UI uses `@ui`; domain cards are presentational with view/state
- [ ] GraphQL mapping in helpers; entities have no Apollo
- [ ] State owned at the right folder level
- [ ] Sections share loading / error / empty / success
- [ ] Import direction respects the layer model
- [ ] Copy in owning `i11n.json` + `useI11n(bag)`
- [ ] In-app nav uses `@ui` Link with bare paths
- [ ] Touched stories titled by product area (§12), one story per situation, story tests pass
- [ ] No happy-path / primary empty-error regressions

---

## 17. Where Cursor enforces this

| Rule / skill | Enforces |
| --- | --- |
| `.cursor/rules/repo-structure-and-exports.mdc` | Colocation, `page.tsx`, concern folders, barrels, Storybook titles |
| `.cursor/rules/ui-layer-boundaries.mdc` | `src/ui` folder shape, primitives vs shell chrome |
| `.cursor/rules/i11n-colocation.mdc` | Colocated bags + `useI11n` |
| `.cursor/rules/app-route-page-data-flow.mdc` | `page.tsx` orchestration + lifecycle |
| `.cursor/rules/graphql-*.mdc` | Colocation + codegen |
| `.cursor/rules/forms-zod.mdc` | Zod forms |
| `.cursor/rules/no-useeffect-callback-ref.mdc` | Effect avoidance |
| `.cursor/rules/chakra-next-link.mdc` | `@ui` Link + locale-aware hrefs |
| `.cursor/rules/dual-theme-storybook-ui.mdc` | Tokens + stories |
| `.cursor/skills/storybook-story-conventions` | Story file/title patterns |
| `.cursor/skills/slashie-design` | Brand / UX language |
| `.cursor/skills/page-refactor-audit` | Bring a route up to these standards |

When conventions change, update **this guidebook first**, then the matching Cursor rules/skills.

---

## 18. i11n (copy bags)

Locale is **global** (`LocaleProvider` / `useLocale` / `useLocalizedHref`). Copy bags are **local** to the owner.

```ts
import { useI11n } from '@/i18n/useI11n'
import bag from './i11n.json'

const t = useI11n(bag)
```

| Owner | Bag path |
| --- | --- |
| `src/ui/<Name>/` | `src/ui/<Name>/i11n.json` |
| Route / segment | next to `page.tsx` or segment root |
| Connected adapter | Presentational copy on the `@ui` folder; adapter wires cookies/Apollo |

- No mega-global product dictionary; no thin named wrappers (`useHeaderI11n`, …).
- Prefer one owner + import over duplicating keys.
- List required product bags in `src/i18n/locales.test.ts`.
- **Which words:** one word per thing in each language, and how a line is written, are in the wiki (Foundations, Words).
  `enWords.test.ts`, `zhWords.test.ts` and `marks.test.ts` in `src/i18n` read every bag, and fail on a second word for the
  same thing, spoken Cantonese, a straight quote mark or an em dash.
- **A failed request** gets its words from `useApiErrorMessage(own?)`: the screen's own line for that API code, then the
  shared one (`src/utils/apiErrors/i11n.json`, one line per code in both languages), then the fallback the call passes.
  Never show the API's own sentence. A new API code gets its two lines there first.
