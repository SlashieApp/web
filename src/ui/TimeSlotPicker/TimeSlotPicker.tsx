'use client'

import { Box, Flex, HStack, Stack, Text, chakra } from '@chakra-ui/react'
import {
  type ChangeEvent,
  type MouseEvent,
  useCallback,
  useId,
  useRef,
} from 'react'
import { flushSync } from 'react-dom'
import { LuPlus, LuX } from 'react-icons/lu'

import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { sdlFigure, sdlFocusRing, sdlMotion } from '@/theme/styles'
import { removeKeepingFocus } from '@/utils/focusAfterRemoval'
import {
  TIME_SLOT_DURATION_PRESETS,
  TIME_SLOT_MAX,
  type TimeSlotDraft,
  validateTimeSlotDrafts,
} from '@/utils/timeSlots'

import { Button } from '../Button'
import { FormErrorText } from '../FormField/FormErrorText'
import { FormField } from '../FormField/FormField'
import { FormStack } from '../FormStack/FormStack'
import { IconButton } from '../IconButton'
import { Input } from '../Input/Input'
import { Select } from '../Select'

import bag from './i11n.json'

/** Days shown from today; extends to reach an already-chosen later date. */
const STRIP_DAYS = 56
const STRIP_MAX_DAYS = 366

const DayButton = chakra('button')

const pad2 = (n: number) => String(n).padStart(2, '0')

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export type TimeSlotPickerProps = {
  value: TimeSlotDraft[]
  onChange: (next: TimeSlotDraft[]) => void
  /** Show per-slot errors (after a submit attempt). */
  showErrors?: boolean
  max?: number
  now?: Date
}

export function emptyTimeSlotDraft(): TimeSlotDraft {
  return { date: '', time: '', durationMinutes: null }
}

/** The strip's days in runs of one month, each under its own name. */
function byMonth(days: readonly Date[]): Date[][] {
  const months: Date[][] = []
  for (const day of days) {
    const last = months.at(-1)
    if (last?.[0]?.getMonth() === day.getMonth()) last.push(day)
    else months.push([day])
  }
  return months
}

/**
 * The days to pick from, in one row that scrolls sideways. A day is its name
 * over a round number, 44 to tap. The month stands once above its days and
 * stays in view while they scroll past, so it is never squeezed into a day.
 */
function DayStrip({
  value,
  onChange,
  locale,
  now,
  missing,
  errorId,
}: {
  value: string
  onChange: (ymd: string) => void
  locale: string
  now: Date
  /** No day is picked and one is needed: where the focus goes. */
  missing: boolean
  /** The line that says so, once it shows. */
  errorId?: string
}) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const chosen = value ? new Date(`${value}T12:00:00`) : null
  const daysToChosen =
    chosen && !Number.isNaN(chosen.getTime())
      ? Math.ceil((chosen.getTime() - start.getTime()) / 86_400_000) + 1
      : 0
  const length = Math.min(STRIP_MAX_DAYS, Math.max(STRIP_DAYS, daysToChosen))

  // Once per mount: bring an already-chosen day into view. Horizontal only,
  // so the page never jumps.
  const centreSelectedDay = useCallback((node: HTMLDivElement | null) => {
    const day = node?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!node || !day) return
    const from = node.getBoundingClientRect()
    const box = day.getBoundingClientRect()
    node.scrollLeft += box.left + box.width / 2 - (from.left + from.width / 2)
  }, [])
  const days = Array.from({ length }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })

  return (
    // Each day button carries its full date as its name; the slot around it
    // names the group.
    <HStack
      ref={centreSelectedDay}
      gap={3}
      align="flex-start"
      overflowX="auto"
      // Room for the focus ring, which the scroller would cut. Under the days
      // it is also the 4 above the words for a missing day, so no negative
      // margin there: a scroll bar that takes space would overlap the words.
      p={1}
      mt={-1}
      mx={-1}
      css={{ scrollbarWidth: 'thin' }}
    >
      {byMonth(days).map((month) => (
        <Stack
          key={toYmd(month[0] as Date)}
          gap="form.labelToControl"
          flexShrink={0}
        >
          <Text
            position="sticky"
            left={0}
            w="fit-content"
            fontSize="sm"
            lineHeight="20px"
            fontWeight={500}
            color="text.default"
          >
            {(month[0] as Date).toLocaleDateString(locale, {
              month: 'long',
              // A month of next year says so.
              ...((month[0] as Date).getFullYear() === start.getFullYear()
                ? null
                : { year: 'numeric' }),
            })}
          </Text>
          <HStack gap={1}>
            {month.map((d) => {
              const ymd = toYmd(d)
              const selected = value === ymd
              const takesFocus = missing && d.getTime() === start.getTime()
              return (
                <DayButton
                  key={ymd}
                  type="button"
                  aria-pressed={selected}
                  aria-label={d.toLocaleDateString(locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                  data-slot-missing={takesFocus ? '' : undefined}
                  aria-describedby={takesFocus ? errorId : undefined}
                  className="group"
                  display="flex"
                  flexDirection="column"
                  alignItems="center"
                  gap={1}
                  w="48px"
                  flexShrink={0}
                  borderRadius="lg"
                  cursor="pointer"
                  _focusVisible={sdlFocusRing}
                  onClick={() => onChange(ymd)}
                >
                  <Text
                    as="span"
                    fontSize="xs"
                    lineHeight="16px"
                    fontWeight={500}
                    color="text.muted"
                  >
                    {d.toLocaleDateString(locale, { weekday: 'short' })}
                  </Text>
                  <Box
                    as="span"
                    boxSize="44px"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    borderRadius="full"
                    borderWidth="1px"
                    borderColor={selected ? 'action.primary' : 'border.default'}
                    bg={selected ? 'action.primary' : 'bg.surface'}
                    color={selected ? 'text.onGreen' : 'text.default'}
                    fontSize="md"
                    {...sdlFigure}
                    transitionProperty="background-color, border-color"
                    transitionDuration={sdlMotion.duration.base}
                    transitionTimingFunction={sdlMotion.easing.standard}
                    _groupHover={
                      selected ? undefined : { borderColor: 'border.hover' }
                    }
                  >
                    {d.getDate()}
                  </Box>
                </DayButton>
              )
            })}
          </HStack>
        </Stack>
      ))}
    </HStack>
  )
}

/**
 * Puts the focus on the first thing a time still needs inside `root`: a day,
 * or the start time (missing, past, or the same as the other). False when
 * every time is complete. The form calls it when it can't be sent.
 *
 * On a short phone the form's buttons cover what is under the control, so the
 * words come into view too, and the start time, which is next after a day.
 */
export function focusMissingTime(root: HTMLElement | null): boolean {
  const control = root?.querySelector<HTMLElement>('[data-slot-missing]')
  if (!control) return false
  control.focus()
  // Once the words are drawn. What has the focus goes last: it has to show.
  window.setTimeout(() => {
    const words = control.getAttribute('aria-describedby') ?? ''
    for (const part of [
      control.closest('fieldset')?.querySelector('[type="time"]'),
      document.getElementById(words),
      control,
    ]) {
      part?.scrollIntoView({ block: 'nearest' })
    }
  }, 0)
  return true
}

/**
 * One or two exact time slots: a day, a start time, and an optional length.
 * Used for quote times and reschedule proposals. Values are local wall time;
 * convert with `timeSlotInputsFromDrafts` before sending.
 *
 * A time has no box of its own (Ryan 22 Dec 2026): the picker sits in a form
 * card or a dialog, and a card in a card is one frame too many. One time shows
 * no heading; two are "Time 1" and "Time 2", each with a way to remove it.
 *
 * Form spacing (FE-481): the times sit `sectionGap` (32) apart and the Add
 * button `fieldGap` (20) under the last. A time is a small section: its heading
 * is `sectionTitleToField` (12) above the days, the days and the fields 20
 * apart, and Start time and Duration are labelled FormFields side by side
 * `inlineGap` (12) apart, which stack (20) when there is no room for both. A
 * time's error sits `controlToHelper` (4) under what needs changing: under the
 * days while none is picked, then under Start time and Duration (FE-748).
 */
export function TimeSlotPicker({
  value,
  onChange,
  showErrors = false,
  max = TIME_SLOT_MAX,
  now = new Date(),
}: TimeSlotPickerProps) {
  const copy = useI11n(bag)
  const locale = useLocale() === 'zh-hk' ? 'zh-HK' : 'en-GB'
  const formatDuration = (minutes: number) =>
    minutes < 60
      ? formatMessage(copy.durationMinutes, { count: minutes })
      : minutes === 60
        ? copy.durationHour
        : formatMessage(copy.durationHours, { count: minutes / 60 })
  const slots = value.length > 0 ? value : [emptyTimeSlotDraft()]
  const errors = validateTimeSlotDrafts(slots, now)

  const update = (index: number, patch: Partial<TimeSlotDraft>) => {
    onChange(
      slots.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    )
  }

  /** On to the new time's days: at the most times, the button goes. */
  const addSlot = (event: MouseEvent<HTMLElement>) => {
    const picker = event.currentTarget.closest('[data-focus-group]')
    flushSync(() => onChange([...slots, emptyTimeSlotDraft()]))
    picker
      ?.querySelector<HTMLElement>('fieldset:last-of-type [aria-pressed]')
      ?.focus()
  }

  const several = slots.length > 1
  // Each time's own key, by position: a removal takes its key with it, so the
  // time that is left keeps its block and where its days are scrolled to. A
  // draft has no id of its own.
  const keys = useRef<number[]>([])
  const nextKey = useRef(0)
  const id = useId()
  while (keys.current.length < slots.length) {
    keys.current.push(nextKey.current++)
  }
  // The times (by key) that have said "Pick a day and a start time." under the
  // days. With a day picked the words move, and are not news a second time.
  const saidNoDay = useRef(new Set<number>())

  return (
    <FormStack data-focus-group="">
      <FormStack gap="section">
        {slots.map((slot, index) => {
          const problem = errors[index]
          const error = showErrors ? problem : null
          const heading = copy.slotHeading.replace('{n}', String(index + 1))
          const needsDay = problem != null && !slot.date
          const key = keys.current[index]
          const errorId = error ? `${id}-${key}` : undefined
          if (error !== 'incomplete') saidNoDay.current.delete(key)
          else if (needsDay) saidNoDay.current.add(key)
          const moved = !needsDay && saidNoDay.current.has(key)
          const words = error ? (
            <FormErrorText
              // Another problem is another line, so that it is read out.
              key={error}
              id={errorId}
              role={moved ? undefined : 'alert'}
            >
              {copy.errors[error]}
            </FormErrorText>
          ) : null
          return (
            <Box
              key={key}
              // Names the day, start time and duration as one time.
              as="fieldset"
              aria-label={heading}
              // A fieldset is as wide as its widest content (the day row)
              // unless it is told it may shrink.
              minW={0}
              m={0}
              p={0}
              borderWidth={0}
            >
              {several ? (
                <HStack justify="space-between" mb="form.sectionTitleToField">
                  <Text fontWeight={500}>{heading}</Text>
                  <IconButton
                    type="button"
                    aria-label={`${copy.removeSlot}: ${heading}`}
                    variant="ghost"
                    size="sm"
                    onClick={(event) =>
                      removeKeepingFocus(event, () => {
                        keys.current.splice(index, 1)
                        onChange(slots.filter((_, i) => i !== index))
                      })
                    }
                  >
                    <LuX />
                  </IconButton>
                </HStack>
              ) : null}
              <FormStack>
                {/* No gap: the days' scroller already ends 4 under them. */}
                <Stack gap={0}>
                  <DayStrip
                    value={slot.date}
                    onChange={(date) => update(index, { date })}
                    locale={locale}
                    now={now}
                    missing={needsDay}
                    errorId={errorId}
                  />
                  {needsDay ? words : null}
                </Stack>
                <Stack gap="form.controlToHelper">
                  <Flex
                    columnGap="form.inlineGap"
                    rowGap="form.fieldGap"
                    align="flex-start"
                    flexWrap="wrap"
                  >
                    <Box flex="1 1 140px">
                      <FormField label={copy.startTime}>
                        <Input
                          type="time"
                          value={slot.time}
                          data-slot-missing={
                            problem != null && !needsDay ? '' : undefined
                          }
                          aria-describedby={needsDay ? undefined : errorId}
                          onChange={(e: ChangeEvent<HTMLInputElement>) =>
                            update(index, { time: e.target.value })
                          }
                        />
                      </FormField>
                    </Box>
                    <Box flex="1 1 160px">
                      <FormField label={copy.duration}>
                        <Select
                          value={
                            slot.durationMinutes == null
                              ? ''
                              : String(slot.durationMinutes)
                          }
                          onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                            update(index, {
                              durationMinutes: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                        >
                          {TIME_SLOT_DURATION_PRESETS.map((minutes) => (
                            <option
                              key={minutes ?? 'none'}
                              value={minutes ?? ''}
                            >
                              {minutes == null
                                ? copy.noSetEnd
                                : formatDuration(minutes)}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    </Box>
                  </Flex>
                  {needsDay ? null : words}
                </Stack>
              </FormStack>
            </Box>
          )
        })}
      </FormStack>
      {slots.length < max ? (
        <Button
          type="button"
          variant="secondary"
          alignSelf="flex-start"
          data-focus-add=""
          onClick={addSlot}
        >
          <LuPlus aria-hidden />
          {copy.addSlot}
        </Button>
      ) : null}
    </FormStack>
  )
}
