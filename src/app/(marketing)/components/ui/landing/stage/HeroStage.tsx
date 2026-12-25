'use client'

import type { ReactNode } from 'react'
import {
  LuArrowLeft,
  LuCalendar,
  LuCalendarClock,
  LuCalendarX,
  LuChevronDown,
  LuCreditCard,
  LuEllipsisVertical,
  LuEye,
  LuMapPin,
  LuMessageCircle,
  LuMessageSquareText,
  LuPencil,
  LuShare2,
  LuShieldCheck,
  LuTag,
  LuTrash2,
  LuX,
} from 'react-icons/lu'

import {
  type Act,
  Button,
  Collapse,
  Count,
  Notification,
  Phone,
  Roll,
  Spinner,
  Stage,
  States,
  Window,
} from '@/app/(marketing)/components/stage'

import { ExampleTag } from '../ExampleTag'
import { StageMap } from './StageMap'
import type {
  HeroStageCopy,
  HeroStageQuote,
  HeroStageTask,
  HeroStageUi,
} from './heroStageCopy'
import './stageLook.css'
import './heroStage.css'

export type { HeroStageCopy } from './heroStageCopy'

/** Slashie's mark, the app icon on a notification. */
const MARK_SRC = '/images/slashie-mark.svg'

// The landing's hero scene (FE-542, redrawn for FE-712): the customer's own
// task page, drawn from the real one (`tasks/[slug]`, owner view) with the
// product's own words. Quotes arrive, the customer compares them and accepts
// one.
//
// The quotes sit right under the title. Each one that arrives is counted by
// the heading, the pin's price range and the green button: "View 1 quote",
// "Compare 2 quotes", "Compare 3 quotes". The customer presses it, the page
// goes to the quotes, Accept on the best match opens the real "Accept this
// quote?" dialog, and the page goes back up to the booking: its time as the
// one large figure over Booked, Job day, Invoice sent and Paid, with Your
// worker and Message beside the title.
//
// Wide (a desktop column): the web page in a browser window. Compact (a phone
// column): the same page in the app, on a phone. There each quote is
// announced by a notification, and the main button is pinned to the foot of
// the screen until the quotes are in view.
//
// In both, a second task then gets its second quote, which is also how the
// loop resets without anything rewinding in view.

type Layout = 'wide' | 'compact'
/** `done`: accepted, and the page is on its way back up to the booking. */
type Dialog = 'closed' | 'open' | 'busy' | 'done'

type S = {
  scene: 0 | 1
  /** Per task: arriving quotes opened, and landed (counted everywhere). */
  open: [number, number]
  landed: [number, number]
  /** Per task: how far its page is scrolled, in stage pixels. */
  scrolled: [number, number]
  /** The first task's accept dialog. */
  dialog: Dialog
  /** The first task is booked: the customer accepted the best match. */
  booked: boolean
  /** The phone's notification for an arriving quote. */
  note: null | { scene: 0 | 1; i: number; out: boolean }
}

const START: S = {
  scene: 0,
  open: [0, 0],
  landed: [0, 0],
  scrolled: [0, 0],
  dialog: 'closed',
  booked: false,
  note: null,
}

/** The frame that tells the story on its own: three quotes, ready to compare. */
const POSTER: S = { ...START, open: [2, 0], landed: [2, 0] }

const set2 = <T,>(pair: [T, T], i: number, v: T): [T, T] =>
  i === 0 ? [v, pair[1]] : [pair[0], v]

/** Where each task's pin sits on its map header, as fractions: [wide, compact]. */
const PINS: [[number, number], [number, number]][] = [
  [
    [0.74, 0.32],
    [0.7, 0.5],
  ],
  [
    [0.64, 0.3],
    [0.62, 0.5],
  ],
]

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  )

/** The quote the customer accepts on the first task: the last to arrive. */
const acceptedOf = (task: HeroStageTask) => task.pulses[task.pulses.length - 1]

/** The owner's pin: the one price, or the lowest to the highest. */
function priceRange(quotes: readonly { price: number }[]) {
  const prices = quotes.map((quote) => quote.price)
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  return low === high ? `£${low}` : `£${low}–£${high}`
}

// ------------------------------------------------------------- the page

/** A person with no photo: two initials on the neutral disc, as on the page. */
function Initials({ name, small }: { name: string; small?: boolean }) {
  const letters = name
    .split(' ')
    .map((word) => word[0])
    .join('')
  return (
    <span className={small ? 'sh-initials sh-initials--small' : 'sh-initials'}>
      {letters.slice(0, 2)}
    </span>
  )
}

/** One quote, as the task page's `QuoteRow` lays it out for the owner. */
function QuoteRow({
  q,
  responded,
  target,
  best,
  copy,
}: {
  q: HeroStageQuote
  responded: string
  /** Set on the one quote the customer accepts: the hand goes to it. */
  target?: string
  /** The one green Accept: every other quote's is outlined. */
  best?: boolean
  copy: HeroStageCopy
}) {
  const { ui } = copy
  return (
    <div className="sh-quote">
      <div className="sh-quote__head">
        <Initials name={q.name} />
        <div className="sh-quote__who">
          <div className="sh-quote__line">
            <span className="sh-quote__name">{q.name}</span>
            <span className="sh-best" data-on={best || undefined}>
              {ui.bestMatch}
            </span>
          </div>
          {/* A narrow line breaks between the two, never inside either */}
          <div className="sh-quote__meta">
            <span>{q.slot} ·</span> <span>{responded}</span>
          </div>
        </div>
        <span className="sh-quote__price">£{q.price}</span>
      </div>
      <div className="sh-quote__note">{q.note}</div>
      <div className="sh-quote__actions">
        <span className="sh-chat">
          <LuMessageCircle size={18} aria-hidden="true" />
        </span>
        <Button
          variant={best ? 'primary' : 'secondary'}
          className="sh-accept"
          data-target={target}
          data-cursor="hand"
        >
          {ui.accept}
        </Button>
      </div>
    </div>
  )
}

/** A heading with its facts on the left line, as the page's `TimelineGroup`. */
function Group({
  label,
  edit,
  children,
}: {
  label: string
  /** The owner's pencil, while the task can be edited. */
  edit?: boolean
  children: ReactNode
}) {
  return (
    <div className="sh-group">
      <div className="sh-group__head">
        {label}
        {edit ? <LuPencil size={14} aria-hidden="true" /> : null}
      </div>
      {children}
    </div>
  )
}

/** An icon and its fact. A category, a day and a payment method are pills. */
function Fact({
  icon,
  pill,
  children,
}: {
  icon: ReactNode
  pill?: boolean
  children: ReactNode
}) {
  return (
    <div className="sh-fact">
      {icon}
      <span className={pill ? 'sh-pill' : 'sh-fact__text'}>{children}</span>
    </div>
  )
}

/** The summary card while the task is open: what the customer posted. */
function TaskCard({ t, ui }: { t: HeroStageTask; ui: HeroStageUi }) {
  return (
    <section className="sh-card sh-task">
      <div className="sh-cardtitle">{ui.yourTask}</div>
      <div className="sh-groups">
        <Group label={ui.location} edit>
          <Fact icon={<LuMapPin size={16} aria-hidden="true" />}>{t.area}</Fact>
          <p className="sh-fact__note">{ui.locationNote}</p>
        </Group>
        <Group label={ui.task} edit>
          <Fact icon={<LuTag size={16} aria-hidden="true" />} pill>
            {t.kind}
          </Fact>
        </Group>
        <Group label={ui.when} edit>
          <Fact icon={<LuCalendar size={16} aria-hidden="true" />} pill>
            {t.date}
          </Fact>
        </Group>
        <Group label={ui.budget} edit>
          <div className="sh-total">
            <span>{ui.fixedPrice}</span>
            <span className="sh-total__price">£{t.budget}</span>
          </div>
          <Fact icon={<LuCreditCard size={16} aria-hidden="true" />} pill>
            {ui.cash}
          </Fact>
        </Group>
      </div>
    </section>
  )
}

/** The summary card once booked: the time over the booking's four stages. */
function BookedCard({
  t,
  ui,
  booked,
}: {
  t: HeroStageTask
  ui: HeroStageUi
  booked: boolean
}) {
  const accepted = acceptedOf(t)
  if (!accepted) return null
  const stages = [
    ui.stageBooked,
    ui.stageJobDay,
    ui.stageInvoiceSent,
    ui.stagePaid,
  ]
  return (
    <section className="sh-card sh-booking" data-on={booked || undefined}>
      <div className="sh-cardtitle">{ui.bookedHeadline}</div>
      <p className="sh-subline">{ui.bookedSubline}</p>
      <div className="sh-figure">{accepted.slot}</div>
      <div className="sh-stages">
        {stages.map((name, i) => (
          <span
            key={name}
            className="sh-stagebit"
            data-now={i === 0 || undefined}
          >
            <span className="sh-stagebit__bar" />
            {name}
          </span>
        ))}
      </div>
      <div className="sh-groups">
        <Group label={ui.yourWorker}>
          <div className="sh-person">
            <Initials name={accepted.name} small />
            {accepted.name}
          </div>
        </Group>
        <Group label={ui.agreedPrice}>
          <div className="sh-total">
            <span>{ui.agreedTotal}</span>
            <span className="sh-total__price">£{accepted.price}</span>
          </div>
          <div className="sh-method">{ui.cash}</div>
        </Group>
        <Group label={ui.task}>
          <Fact icon={<LuTag size={16} aria-hidden="true" />} pill>
            {t.kind}
          </Fact>
        </Group>
      </div>
    </section>
  )
}

/** The page's main action: it counts the quotes, then it is your worker. */
function MainCta({
  sc,
  count,
  booked,
  worker,
  ui,
  layout,
}: {
  sc: 0 | 1
  count: number
  booked: boolean
  worker: string
  ui: HeroStageUi
  layout: Layout
}) {
  return (
    <States
      className="sh-cta"
      align={layout === 'wide' ? 'end' : 'center'}
      value={booked ? 'booked' : 'open'}
      states={{
        open: (
          <Button
            variant="primary"
            className="sh-main"
            data-target={`main-${sc}`}
            data-cursor="hand"
          >
            {count === 1 ? ui.viewQuote : fill(ui.compareQuotes, { count })}
          </Button>
        ),
        booked: (
          <span className="sh-worker">
            <span className="sh-worker__who">
              <span className="sh-worker__label">{ui.yourWorker}</span>
              <span className="sh-worker__name">{worker}</span>
            </span>
            <Button variant="primary" className="sh-worker__message">
              {ui.message}
            </Button>
          </span>
        ),
      }}
    />
  )
}

/** Help & actions and Analytics, beside the page on a desktop. */
function Rail({
  t,
  ui,
  count,
  booked,
}: {
  t: HeroStageTask
  ui: HeroStageUi
  count: number
  booked: boolean
}) {
  return (
    <div className="sh-rail">
      <section className="sh-card sh-help" data-booked={booked || undefined}>
        <span className="sh-eyebrow">{ui.helpHeading}</span>
        <States
          className="sh-help__list"
          align="start"
          value={booked ? 'booked' : 'open'}
          states={{
            open: (
              <div className="sh-actions">
                <span className="sh-action">
                  <LuShare2 size={18} aria-hidden="true" />
                  {ui.shareTask}
                </span>
                <span className="sh-action">
                  <LuPencil size={18} aria-hidden="true" />
                  {ui.editTask}
                </span>
                <span className="sh-action">
                  <LuEye size={18} aria-hidden="true" />
                  {ui.previewTask}
                </span>
                <span className="sh-action">
                  <LuShieldCheck size={18} aria-hidden="true" />
                  {ui.payingSafely}
                </span>
                <span className="sh-action" data-tone="danger">
                  <LuTrash2 size={18} aria-hidden="true" />
                  {ui.cancelTask}
                </span>
              </div>
            ),
            booked: (
              <div className="sh-actions">
                <span className="sh-action">
                  <LuCalendarClock size={18} aria-hidden="true" />
                  {ui.reschedule}
                </span>
                <span className="sh-action" data-tone="danger">
                  <LuCalendarX size={18} aria-hidden="true" />
                  {ui.cancelBooking}
                </span>
                <span className="sh-action">
                  <LuShare2 size={18} aria-hidden="true" />
                  {ui.shareTask}
                </span>
                <span className="sh-action">
                  <LuShieldCheck size={18} aria-hidden="true" />
                  {ui.payingSafely}
                </span>
              </div>
            ),
          }}
        />
      </section>
      <section className="sh-card sh-analytics">
        <span className="sh-eyebrow">{ui.analytics}</span>
        <div className="sh-stat">
          <LuEye size={16} aria-hidden="true" />
          <span>{ui.views}</span>
          <span className="sh-stat__value">{t.views}</span>
        </div>
        <div className="sh-stat">
          <LuMessageSquareText size={16} aria-hidden="true" />
          <span>{ui.quotes}</span>
          <span className="sh-stat__value">
            <Count value={count} duration={500} />
          </span>
        </div>
      </section>
    </div>
  )
}

function TaskPage({
  sc,
  s,
  copy,
  layout,
}: {
  sc: 0 | 1
  s: S
  copy: HeroStageCopy
  layout: Layout
}) {
  const { ui } = copy
  const t = copy.tasks[sc]
  if (!t) return null
  const compact = layout === 'compact'
  const booked = sc === 0 && s.booked
  const landed = s.landed[sc]
  const quotes = [...t.base, ...t.pulses.slice(0, landed)]
  const count = quotes.length
  const accepted = acceptedOf(t)
  const scrolled = s.scrolled[sc]
  const pin = PINS[sc]?.[compact ? 1 : 0] ?? [0.7, 0.4]
  const cta = (
    <MainCta
      sc={sc}
      count={count}
      booked={booked}
      worker={accepted?.name ?? ''}
      ui={ui}
      layout={layout}
    />
  )
  const open = (
    <div className="sh-stack">
      <section className="sh-quotes" data-target={`quotes-${sc}`}>
        <div className="sh-quotes__head">
          <span className="sh-cardtitle">
            <Roll>
              {count === 1 ? ui.quotesOne : fill(ui.quotesMany, { count })}
            </Roll>
          </span>
          {/* Two quotes or more can be sorted, as on the page */}
          <span className="sh-sort" data-on={count > 1 || undefined}>
            <span className="sh-sort__label">{ui.sortLabel}</span>
            <span className="sh-sort__value">
              {ui.sortRecommended}
              <LuChevronDown size={14} aria-hidden="true" />
            </span>
          </span>
        </div>
        {/* The best match first: each new quote is it, so it opens at the top
            and the rest move down */}
        {t.pulses
          .map((q, i) => ({ q, i }))
          .reverse()
          .map(({ q, i }) => (
            <Collapse key={q.name} open={s.open[sc] > i} reveal="drop">
              <QuoteRow
                q={q}
                responded={ui.respondedJustNow}
                target={sc === 0 && q === accepted ? 'accept' : undefined}
                best={landed === i + 1}
                copy={copy}
              />
            </Collapse>
          ))}
        {t.base.map((q) => (
          <QuoteRow
            key={q.name}
            q={q}
            responded={fill(ui.respondedMinutes, { count: q.minutes })}
            copy={copy}
          />
        ))}
      </section>
      <TaskCard t={t} ui={ui} />
    </div>
  )

  return (
    <div
      className="sh-scene"
      data-on={s.scene === sc || undefined}
      aria-hidden={s.scene !== sc || undefined}
    >
      <div className="sh-viewport" data-target={`page-${sc}`}>
        <div
          className="sh-sheet"
          style={{ transform: `translate3d(0, ${-scrolled}px, 0)` }}
        >
          <div className="sh-maphead">
            <StageMap phone={compact} />
            <span className="sh-maphead__fade" />
            <span
              className="sh-pin"
              style={{ left: `${pin[0] * 100}%`, top: `${pin[1] * 100}%` }}
            >
              <span className="sh-pin__price">
                <Roll>{priceRange(quotes)}</Roll>
              </span>
            </span>
            <div className="sh-titleblock">
              <div className="sh-title">
                {t.title}
                <span
                  className="sh-status"
                  data-tone={booked ? 'booked' : 'open'}
                >
                  <span className="sh-status__dot" />
                  <Roll>{booked ? ui.booked : ui.open}</Roll>
                </span>
              </div>
              {compact ? null : cta}
            </div>
          </div>

          <div className="sh-grid">
            {sc === 0 ? (
              <States
                className="sh-main-col"
                align="start"
                value={booked ? 'booked' : 'open'}
                states={{
                  open,
                  booked: <BookedCard t={t} ui={ui} booked={booked} />,
                }}
              />
            ) : (
              open
            )}
            {compact ? null : (
              <Rail t={t} ui={ui} count={count} booked={booked} />
            )}
          </div>
        </div>

        {/* The page header's bar (FE-458): over the map at the top, solid with the title once scrolled */}
        <div className="sh-appbar" data-solid={scrolled > 0 || undefined}>
          <span className="sh-iconbtn">
            <LuArrowLeft size={18} aria-hidden="true" />
          </span>
          <span className="sh-appbar__title">{t.title}</span>
          <span className="sh-iconbtn">
            <LuEllipsisVertical size={18} aria-hidden="true" />
          </span>
        </div>

        {compact ? (
          // The pinned button steps aside once the quotes are in view, and
          // comes back as the worker's bar when the booking lands
          <div
            className="sh-pinbar"
            data-off={
              (!booked &&
                (scrolled > 0 || (sc === 0 && s.dialog !== 'closed'))) ||
              undefined
            }
          >
            {cta}
          </div>
        ) : null}

        {sc === 0 ? (
          <AcceptDialog state={s.dialog} quote={accepted} ui={ui} />
        ) : null}
      </div>
    </div>
  )
}

/** The task page's accept confirmation (`SafetyConfirmDialog` with a time to pick). */
function AcceptDialog({
  state,
  quote,
  ui,
}: {
  state: Dialog
  quote: HeroStageQuote | undefined
  ui: HeroStageUi
}) {
  const shown = state === 'open' || state === 'busy'
  return (
    <div className="sh-modal" data-open={shown || undefined}>
      <span className="sh-modal__scrim" />
      <div className="sh-dialog">
        <div className="sh-dialog__head">
          <span className="sh-dialog__title">{ui.acceptTitle}</span>
          <span className="sh-dialog__close">
            <LuX size={16} aria-hidden="true" />
          </span>
        </div>
        <span className="sh-dialog__label">{ui.pickSlot}</span>
        <span className="sh-radio">
          <span className="sh-radio__dot" />
          {quote?.slot}
        </span>
        <span className="sh-dialog__hint">{ui.pickSlotHint}</span>
        <p className="sh-dialog__text">
          {ui.safetyLine}{' '}
          <span className="sh-dialog__link">{ui.payingSafely}</span>
        </p>
        <p className="sh-dialog__text">{ui.acceptHint}</p>
        <div className="sh-dialog__foot">
          <Button className="sh-dialog__button">{ui.cancel}</Button>
          <Button
            variant="primary"
            className="sh-dialog__button"
            data-target="confirm"
            data-cursor="hand"
          >
            <States
              value={state === 'busy' || state === 'done' ? 'busy' : 'idle'}
              states={{ idle: ui.acceptQuote, busy: <Spinner size={16} /> }}
            />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- script

/** A quote arrives at the top of the list, then everything counts it. */
async function arrive(a: Act<S>, sc: 0 | 1, i: number, notify: boolean) {
  if (notify) {
    await a.set({ note: { scene: sc, i, out: false } })
    await a.wait(520)
  }
  await a.set((s) => ({ open: set2(s.open, sc, i + 1) }))
  await a.wait(460)
  await a.set((s) => ({ landed: set2(s.landed, sc, i + 1) }))
  if (notify) {
    await a.wait(700)
    await a.set((s) => ({ note: s.note && { ...s.note, out: true } }))
    await a.wait(320)
    await a.set({ note: null })
  }
}

/** The page header's bar, by design: the quotes stop just under it. */
const APPBAR = { wide: 56, compact: 106 }

/** How far a task's page scrolls to bring its quotes up under the header. */
function scrollToQuotes(a: Act<S>, sc: 0 | 1, layout: Layout) {
  const page = a.rect(`page-${sc}`, { layout: true })
  const quotes = a.rect(`quotes-${sc}`, { layout: true })
  return Math.max(0, Math.round(quotes.y - page.y - APPBAR[layout] - 12))
}

function script(layout: Layout) {
  const notify = layout === 'compact'
  return async (a: Act<S>) => {
    await a.wait(900)

    // Two more quotes arrive. The heading, the pin and the button count them
    a.mark('first')
    await arrive(a, 0, 0, notify)
    await a.wait(notify ? 250 : 950)
    a.mark('second')
    await arrive(a, 0, 1, notify)
    await a.wait(notify ? 500 : 1300)

    // The customer presses Compare 3 quotes, and the page goes to them
    a.mark('compare')
    await a.click({ at: 'main-0', x: 0.92, y: 0.68 })
    await a.wait(120)
    await a.set((s) => ({
      scrolled: set2(s.scrolled, 0, scrollToQuotes(a, 0, layout)),
    }))
    await a.wait(1700)

    // They accept the best match and confirm its time
    a.mark('accept')
    await a.click({ at: 'accept', x: 0.88, y: 0.66 })
    await a.set({ dialog: 'open' })
    // The hand goes to the button and waits there, off the words being read
    await a.wait(180)
    await a.move({ at: 'confirm', x: 0.9, y: 0.68 })
    await a.wait(850)
    await a.click({ at: 'confirm', x: 0.9, y: 0.68 })
    await a.set({ dialog: 'busy' })
    await a.wait(650)

    // Booked: the page goes back to the top, then the booking lands there, in
    // view, never on a page that is still moving
    await a.set((s) => ({
      dialog: 'done',
      scrolled: set2(s.scrolled, 0, 0),
    }))
    // The hand leaves as the page moves, not over another quote's Accept
    await a.move('rest')
    await a.wait(300)
    await a.set({ booked: true })
    a.mark('payoff')
    await a.wait(2700)

    // A second task gets its second quote: the reset, with nothing rewinding
    a.mark('scene')
    await a.set({ scene: 1 })
    await a.wait(700)
    await a.snap((s) => ({
      open: set2(s.open, 0, 0),
      landed: set2(s.landed, 0, 0),
      scrolled: set2(s.scrolled, 0, 0),
      booked: false,
      dialog: 'closed' as const,
    }))
    await a.wait(300)
    a.mark('third')
    await arrive(a, 1, 0, notify)
    await a.wait(notify ? 900 : 1700)

    await a.set({ scene: 0 })
    await a.wait(700)
    await a.snap((s) => ({
      open: set2(s.open, 1, 0),
      landed: set2(s.landed, 1, 0),
    }))
    await a.wait(300)
  }
}

const wideScript = script('wide')
const compactScript = script('compact')

// ---------------------------------------------------------------- designs

/** Each design's stage, and where its window or phone starts in it. */
const WIDE = { width: 1216, height: 600, deviceTop: 44 }
const COMPACT = { width: 390, height: 690, deviceTop: 32 }

/** Where the cursor waits, by design. */
const REST = { wide: { x: 1052, y: 492 }, compact: { x: 312, y: 520 } }

function RestSpot({ layout }: { layout: Layout }) {
  return (
    <span
      data-target="rest"
      style={{
        position: 'absolute',
        left: REST[layout].x,
        top: REST[layout].y,
      }}
    />
  )
}

export function HeroWide({ copy }: { copy: HeroStageCopy }) {
  return (
    <Stage<S>
      width={WIDE.width}
      height={WIDE.height}
      initial={START}
      poster={POSTER}
      script={wideScript}
      fidelity="realistic"
      cursor={{ at: REST.wide }}
      className="sl-look sh sh-wide"
    >
      {(s) => (
        <>
          <Window url={copy.tasks[s.scene]?.url} className="sh-window">
            <div className="sh-scenes">
              <TaskPage sc={0} s={s} copy={copy} layout="wide" />
              <TaskPage sc={1} s={s} copy={copy} layout="wide" />
            </div>
          </Window>
          <RestSpot layout="wide" />
        </>
      )}
    </Stage>
  )
}

export function HeroCompact({ copy }: { copy: HeroStageCopy }) {
  return (
    <Stage<S>
      width={COMPACT.width}
      height={COMPACT.height}
      initial={START}
      poster={POSTER}
      script={compactScript}
      fidelity="realistic"
      cursor={{ at: REST.compact, style: 'touch' }}
      className="sl-look sh sh-compact"
    >
      {(s) => {
        const q = s.note ? copy.tasks[s.note.scene]?.pulses[s.note.i] : null
        return (
          <>
            <Phone width={326} className="sh-phone">
              <div className="sh-scenes">
                <TaskPage sc={0} s={s} copy={copy} layout="compact" />
                <TaskPage sc={1} s={s} copy={copy} layout="compact" />
              </div>
              {q ? (
                <Notification
                  banner
                  className="sh-banner"
                  data-out={s.note?.out || undefined}
                  icon={<img className="sh-appicon" src={MARK_SRC} alt="" />}
                  title={fill(copy.sentQuote, { name: q.name })}
                  body={`£${q.price} · ${q.note}`}
                  time=""
                />
              ) : null}
            </Phone>
            <RestSpot layout="compact" />
          </>
        )
      }}
    </Stage>
  )
}

/** A share of the host's height: the stage scales, and its host with it. */
const deviceTop = (design: typeof WIDE) =>
  `${(design.deviceTop / design.height) * 100}%`

/**
 * The hero scene: both designs, of which the stylesheet shows one by the
 * scene's own width. It is a picture of the product, so a screen reader gets one
 * label for it and none of its rows. The Example tag sits over the stage, not
 * in it, so its words keep their size where the stage is scaled down.
 */
export function HeroStage({ copy }: { copy: HeroStageCopy }) {
  return (
    <div className="sh-hosts" role="img" aria-label={copy.label}>
      <div className="sh-host sh-host--wide">
        <HeroWide copy={copy} />
        {/* Higher than on a phone, to stay off the window's address field. */}
        <ExampleTag deviceTop={deviceTop(WIDE)} rise={15}>
          {copy.exampleTag}
        </ExampleTag>
      </div>
      <div className="sh-host sh-host--compact">
        <HeroCompact copy={copy} />
        <ExampleTag deviceTop={deviceTop(COMPACT)}>
          {copy.exampleTag}
        </ExampleTag>
      </div>
    </div>
  )
}
