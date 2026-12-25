'use client'

import { Box, chakra } from '@chakra-ui/react'
import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useState } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { useI11n } from '@/i18n/useI11n'
import { hitAreaOverlayCss, sdlMotion } from '@/theme/styles'
import { accountNavLabel } from '@/ui/Header/account/accountNav.config'
import menuBag from '@/ui/Header/i11n.json'

import {
  isSettingsSectionOpen,
  settingsSections,
} from '../../helpers/settingsSections'
import bag from '../../i11n.json'

/**
 * Next's own link, so that `replace`, `scroll` and `prefetch` reach it: the
 * library's `Link` renders an `a` and keeps only what HTML knows.
 */
const SectionLink = chakra(NextLink)

/**
 * The settings home's sections (FE-701): Profile, Account and Plan & billing
 * as links on the wave, the open one a white pill. They are links, not tabs:
 * each section is a page with its own address. Switching replaces the page in
 * the history, so Back leaves Settings, and it keeps the scroll, so the top
 * stays where it is. The other two are fetched ahead, as they are small.
 *
 * The pill answers the press at once and slides to its new place; the page
 * under it follows. When the row changes size, it goes with it. What a screen
 * reader hears as the current page is the page that is showing.
 */
export function SettingsSections() {
  const t = useI11n(bag).page
  const menu = useI11n(menuBag)
  const pathname = usePathname()
  const localize = useLocalizedHref()
  const hasWorker = useUserStore((s) => Boolean(s.me?.worker))
  // The section pressed on this page, until its own page shows.
  const [pressed, setPressed] = useState<{ on: string; href: string } | null>(
    null,
  )
  const [pill, setPill] = useState<{
    left: number
    width: number
    slides: boolean
  } | null>(null)

  // On the open section's item: where the pill goes, as the row changes size.
  const followOpen = useCallback((item: HTMLLIElement | null) => {
    if (!item) return
    const place = (slides: boolean) =>
      setPill((last) => {
        const [left, width] = [item.offsetLeft, item.offsetWidth]
        const there = last?.left === left && last.width === width
        return there ? last : { left, width, slides }
      })
    place(true)
    const observer = new ResizeObserver(() => place(false))
    observer.observe(item)
    if (item.parentElement) observer.observe(item.parentElement)
    return () => observer.disconnect()
  }, [])

  return (
    <Box
      as="nav"
      aria-label={t.title}
      data-settings-sections=""
      position="relative"
      w={{ base: 'full', sm: 'fit-content' }}
      maxW="full"
      p={1}
      borderRadius="full"
      bg="whiteAlpha.300"
      // Larger text can make the row wider than a small phone.
      overflowX="auto"
      scrollbarWidth="none"
    >
      {pill ? (
        <Box
          aria-hidden
          data-settings-pill=""
          position="absolute"
          top={1}
          h="36px"
          borderRadius="full"
          bg="white"
          style={{ left: pill.left, width: pill.width }}
          transitionProperty={pill.slides ? 'left, width' : 'none'}
          transitionDuration={sdlMotion.duration.moderate}
          transitionTimingFunction={sdlMotion.easing.standard}
          _motionReduce={{ transition: 'none' }}
        />
      ) : null}
      <chakra.ul display="flex" gap={1} m={0} p={0} listStyleType="none">
        {settingsSections(pathname, hasWorker).map(({ id, label, href }) => {
          const showing = isSettingsSectionOpen(pathname, href)
          const open =
            pressed?.on === pathname ? pressed.href === href : showing
          return (
            <chakra.li
              key={id}
              ref={open ? followOpen : undefined}
              flex={{ base: '1 0 auto', sm: '0 0 auto' }}
            >
              <SectionLink
                href={localize(href)}
                prefetch
                replace
                scroll={false}
                aria-current={showing ? 'page' : undefined}
                onNavigate={() => setPressed({ on: pathname, href })}
                display="flex"
                alignItems="center"
                textDecoration="none"
                outline="none"
                justifyContent="center"
                h="36px"
                // 8px on phones, where the items grow into any spare room: the
                // three of them then fit a 320 one.
                px={{ base: 2, sm: 4 }}
                borderRadius="full"
                fontSize="sm"
                fontWeight={500}
                whiteSpace="nowrap"
                color={open ? 'wave.ink' : 'text.onBrand'}
                css={hitAreaOverlayCss}
                transitionProperty="color, background-color"
                transitionDuration={sdlMotion.duration.moderate}
                _hover={open ? undefined : { bg: 'whiteAlpha.200' }}
                _focusVisible={{
                  outline: '2px solid',
                  outlineColor: 'text.onBrand',
                  outlineOffset: '1px',
                }}
              >
                {accountNavLabel(menu, id, label)}
              </SectionLink>
            </chakra.li>
          )
        })}
      </chakra.ul>
    </Box>
  )
}
