'use client'

import { Box, chakra } from '@chakra-ui/react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { LuArrowRight, LuPencilLine } from 'react-icons/lu'

import {
  START_TITLE_MAX_LENGTH,
  createTaskPathWithTitle,
} from '@/app/(stepflow)/tasks/create/helpers/createTaskStartTitle'
import { useHasAuthSession } from '@/app/helpers/useHasAuthSession'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { formControlShellInteraction } from '@/theme/styles'
import { Button, Input } from '@ui'

import { type LandingSession, landingCtaPath } from '../sections/landingCtaPath'

const HeroTaskForm = chakra('form')

type HeroTaskCtaProps = {
  placeholder: string
  submitLabel: string
  ariaLabel: string
}

/** Height of the hero's pill (tone refresh, train 2, hero). */
const HERO_TASK_HEIGHT = '52px'

// The form's own width, not the window's, decides what fits in the pill, so that
// the placeholder is never cut. Two of these can hold at once, and Chakra sorts
// them by length, so no two set the same thing.
/** The pencil, the text and the button share the pill and sit closer (390). */
const CLOSER = '@container (21.25rem <= width < 23rem)'
/** Under this the pencil goes (375). */
const NO_PENCIL = '@container (width < 22rem)'
/** Under this the button takes its own row (360). */
const STACKED = '@container (width < 21.25rem)'

// Said from the wrapper, so that it wins over the `Input`'s own style props.
const PENCIL = '& > [data-hero-task-pencil]'
const FIELD = '& > [data-hero-task-field]'
const TEXT = `${FIELD} > input`
/** Spread into `rootProps`, whose type takes no `data-` key written out. */
const FIELD_MARK = { 'data-hero-task-field': '' }

/** The search pill's look (`Input pill`), drawn here round field and button. */
const pillCss = {
  borderRadius: 'full',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'border.strong',
  bg: 'bg.surface',
  boxShadow: 'e1',
  ...formControlShellInteraction,
} as const

/** Takes the look off the box it is put on. */
const bareCss = {
  borderWidth: 0,
  bg: 'transparent',
  boxShadow: 'none',
  _focusWithin: { boxShadow: 'none' },
} as const

/**
 * Post a task with what was typed as its title (`createTaskPathWithTitle`).
 * A guest has no account yet, so like every "Post a task" on the landing it
 * goes by `/register?next=` and the title rides in `next`; a visitor with a
 * session goes straight to the form (`landingCtaPath`).
 */
export function heroTaskHref(
  typed: string,
  session: LandingSession = 'guest',
): string {
  return landingCtaPath(createTaskPathWithTitle(typed), session)
}

/**
 * The hero's action (FE-542): say what you need done, then Post a task. One
 * 52px pill (the `Input` primitive's search shape: a 1px `border.strong`
 * hairline that steps to `border.hover` and, on focus, to the green 600
 * `border.focus` ring) with the green Post a task pill inside it, on the
 * right. The placeholder is `text.subtle`, and it is never cut: a narrow form
 * drops the pencil, and a narrower one puts the button on its own row under the
 * field, which then is the pill by itself. Submitting goes to sign-up and on to
 * Post a task (straight to it with a session), which starts with the typed text
 * as the task's title; empty goes to the same place with no title. The green
 * pill is the one green fill in the hero, and carries the
 * `data-page-green-action` hook the header watches.
 */
export function HeroTaskCta({
  placeholder,
  submitLabel,
  ariaLabel,
}: HeroTaskCtaProps) {
  const router = useRouter()
  const localize = useLocalizedHref()
  const session = useHasAuthSession() ? 'signedIn' : 'guest'
  const [typed, setTyped] = useState('')

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    router.push(localize(heroTaskHref(typed, session)))
  }

  return (
    <HeroTaskForm
      onSubmit={onSubmit}
      w="full"
      maxW="34rem"
      containerType="inline-size"
    >
      <Box
        data-hero-task-pill=""
        display="flex"
        alignItems="center"
        gap={1}
        minH={HERO_TASK_HEIGHT}
        // The green pill sits a hair inside the hairline.
        pr="3px"
        css={{
          ...pillCss,
          [FIELD]: bareCss,
          [TEXT]: { pl: 1, pr: 1 },
          [CLOSER]: {
            [PENCIL]: { pl: 3.5, pr: 0 },
            [TEXT]: { pr: 0 },
            '& > button': { px: 3 },
          },
          [NO_PENCIL]: {
            [PENCIL]: { display: 'none' },
            [TEXT]: { pl: 4 },
          },
          [STACKED]: {
            ...bareCss,
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: 2,
            pr: 0,
            // The field is the pill by itself now.
            [FIELD]: { ...pillCss, flex: 'none', minH: HERO_TASK_HEIGHT },
            [TEXT]: { pr: 4 },
          },
        }}
      >
        <Box
          data-hero-task-pencil=""
          color="text.subtle"
          aria-hidden
          flexShrink={0}
          display="flex"
          pl={{ base: 4, md: 5 }}
          pr={1}
        >
          <LuPencilLine size={18} />
        </Box>
        <Input
          pill
          name="title"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          enterKeyHint="go"
          maxLength={START_TITLE_MAX_LENGTH}
          rootProps={{
            ...FIELD_MARK,
            flex: 1,
            minW: 0,
            // The pill's height less its two hairlines.
            minH: `calc(${HERO_TASK_HEIGHT} - 2px)`,
          }}
        />
        <Button
          type="submit"
          size="md"
          variant="primary"
          // The page's green action: the header's Get started gives way
          // while this pill is on screen (`pageGreenWatch`).
          data-page-green-action=""
          px={{ base: 3.5, md: 5 }}
          aria-label={submitLabel}
        >
          {submitLabel}
          <Box
            as="span"
            display={{ base: 'none', sm: 'inline-flex' }}
            aria-hidden
          >
            <LuArrowRight size={18} />
          </Box>
        </Button>
      </Box>
    </HeroTaskForm>
  )
}
