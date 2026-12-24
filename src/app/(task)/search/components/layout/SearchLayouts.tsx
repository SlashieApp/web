'use client'

import { Box, HStack, Stack } from '@chakra-ui/react'

import { useI11n } from '@/i18n/useI11n'
import { SEARCH_LIST_COLUMN_W } from '@/theme/pageContainer'
import { sdlMotion } from '@/theme/styles'
import { GetAppButton, Logo, PageContainer } from '@ui'

import { useMarketplaceMapState } from '../../../context/MarketplaceMapSession'
import { useTaskBrowseData } from '../../../context/TaskBrowseProvider'
import { SEARCH_BOTTOM_CHROME_VAR } from '../../../helpers/marketplaceMap/overlay/config'
import searchBag from '../../i11n.json'

import { MobileTaskCarousel } from '../../../components/(mobile)/layout/MobileTaskCarousel'
import { MobileTaskSearchSheet } from '../../../components/(mobile)/layout/MobileTaskSearchSheet'
import { TaskList } from '../../../components/(web)/layout/TaskList'
import { TaskBrowseSearchThisAreaButton } from '../../../components/ui/TaskBrowseSearchThisAreaButton'
import { TaskSearch } from '../../../components/ui/TaskSearch'
import { TaskSearchFilters } from '../../../components/ui/TaskSearchFilters'
import { TaskTag } from '../../../components/ui/TaskTag'
import { useIsTouchMobileDevice } from '../../../helpers/touchMobileDevice'
import {
  SEARCH_CHROME_TOP_PX,
  SEARCH_LOGO_BAND_PX,
  SEARCH_LOGO_PX,
  SEARCH_LOGO_W_PX,
  SEARCH_TOP_CHROME_VAR,
  SEARCH_TOUCH_CTRL_TOP,
} from '../../helpers/searchChrome'
import { SearchResultsListTitle } from '../results/SearchResultsListTitle'

/** Desktop split view for /search: search panel (field, chips, results) over the map. */
export function WebSearchLayout() {
  return (
    <Box
      flex={1}
      minH={0}
      h="full"
      w="full"
      position="relative"
      overflow="hidden"
      display={{ base: 'none', lg: 'block' }}
    >
      <Box
        position="absolute"
        inset={0}
        zIndex={2}
        display="flex"
        justifyContent="center"
        pointerEvents="none"
      >
        <PageContainer h="full" w="full">
          <Box
            data-search-list-column=""
            py={2}
            w={{ base: 'full', md: SEARCH_LIST_COLUMN_W }}
            maxW={SEARCH_LIST_COLUMN_W}
            h="full"
            pointerEvents="auto"
            display="flex"
            flexDirection="column"
          >
            <Stack gap={2} flexShrink={0}>
              <TaskSearch mode="input" />
              <TaskSearchFilters />
            </Stack>

            <Box
              flex={1}
              minH={0}
              w="full"
              pt={2}
              display="flex"
              flexDirection="column"
              overflow="hidden"
            >
              <TaskList header={<SearchResultsListTitle />} />
            </Box>
          </Box>
        </PageContainer>
      </Box>

      <TaskBrowseSearchThisAreaButton overlay />
    </Box>
  )
}

/** Keep a measure of the floating chrome on `<html>`, as a CSS variable in px. */
function publishChrome(
  name: string,
  measure: (node: HTMLDivElement) => number,
) {
  return (node: HTMLDivElement | null) => {
    if (!node || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.setProperty(name, `${Math.ceil(measure(node))}px`)
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty(name)
    }
  }
}

/** Publish where the search bar and chips end: the cards at the foot stop there. */
const trackTopChrome = publishChrome(
  SEARCH_TOP_CHROME_VAR,
  (node) => node.offsetTop + node.offsetHeight,
)

/**
 * Publish the card stack's height so the Mapbox mark always sits just above
 * it, whether or not Search this area shows or a title wraps.
 */
const trackBottomChrome = publishChrome(
  SEARCH_BOTTOM_CHROME_VAR,
  (node) => node.getBoundingClientRect().height,
)

/**
 * FE-208 logo motion: fades up and out once a task starts opening (the map
 * session's `prepareDetail` runs before the route changes, so it plays while
 * task detail loads), and fades down and in whenever search mounts.
 */
const SEARCH_LOGO_MOTION_CSS = {
  transitionProperty: 'opacity, transform',
  transitionDuration: sdlMotion.duration.moderate,
  transitionTimingFunction: sdlMotion.easing.standard,
  '@starting-style': { opacity: 0, transform: 'translateY(-16px)' },
  '&[data-leaving]': { opacity: 0, transform: 'translateY(-16px)' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
} as const

/** Mobile /search: map behind, search bar on top (opens the search sheet), task carousel at the bottom. */
export function MobileSearchLayout() {
  const touchPhone = useIsTouchMobileDevice()
  const t = useI11n(searchBag)
  const { retryTasks } = useTaskBrowseData()
  // SearchMapLayer clears a leftover focus before first paint on Back.
  const leavingForTask = useMarketplaceMapState().focusTaskId != null

  return (
    <Box
      flex={1}
      minH={0}
      w="full"
      position="relative"
      minW={0}
      pointerEvents="none"
      display={{ base: 'block', lg: 'none' }}
    >
      <Box
        position="absolute"
        top={`${SEARCH_CHROME_TOP_PX}px`}
        left={0}
        right={0}
        zIndex={4}
        pointerEvents="none"
        display="flex"
        justifyContent="center"
        ref={trackTopChrome}
      >
        <PageContainer>
          {/* Brand above the search bar on phones and tablets (FE-208). The box
              holds the height so the bar doesn't jump when the logo mounts;
              it sits outside the stack's map-control margin to stay centred. */}
          <Box
            h={`${SEARCH_LOGO_BAND_PX}px`}
            pb={4}
            display="grid"
            // Two equal sides keep the logo in the middle, and Get app off it.
            // The one row is the band's height, not the taller button's.
            gridTemplateColumns="minmax(0, 1fr) auto minmax(0, 1fr)"
            gridTemplateRows="minmax(0, 1fr)"
            columnGap={2}
            alignItems="center"
          >
            {/* Tapping the brand refreshes the results (it doesn't navigate).
                The chrome is click-through for the map; only the logo isn't.
                Opening a task fades it up and out; search fades it back in. */}
            <Box
              gridColumn={2}
              minW={`${SEARCH_LOGO_W_PX}px`}
              pointerEvents={leavingForTask ? 'none' : 'auto'}
              display="inline-flex"
              justifyContent="center"
              data-leaving={leavingForTask || undefined}
              css={SEARCH_LOGO_MOTION_CSS}
            >
              <Logo
                h={`${SEARCH_LOGO_PX}px`}
                label={t.refreshLabel}
                onClick={retryTasks}
              />
            </Box>
            {/* Get app sits at the end of the logo row. It asks this box how
                much room the logo leaves it. Around it the map takes taps. */}
            <Box
              gridColumn={3}
              w="full"
              minW={0}
              containerType="inline-size"
              display="flex"
              justifyContent="flex-end"
              data-leaving={leavingForTask || undefined}
              css={SEARCH_LOGO_MOTION_CSS}
            >
              <GetAppButton
                variant="secondary"
                pointerEvents={leavingForTask ? 'none' : 'auto'}
              />
            </Box>
          </Box>
          <Stack gap={2} flexShrink={0} mr={touchPhone ? 0 : 12}>
            <TaskSearch mode="trigger" />
            {/* With no chips the row is gone, and the gap over it with it: the
                chrome ends at the bar. */}
            <HStack gap={1.5} flexWrap="wrap" _empty={{ display: 'none' }}>
              <TaskTag />
            </HStack>
          </Stack>
        </PageContainer>
      </Box>

      {/* From the end of the chips to the foot, where the stack sits. In a
          window too short for it, the box that says there is nothing to show
          scrolls, and a task's card keeps its foot above the bottom bar. */}
      <Box
        position="absolute"
        top={`var(${SEARCH_TOP_CHROME_VAR}, ${SEARCH_TOUCH_CTRL_TOP})`}
        left={0}
        right={0}
        // Search chrome fills main's content box (above CLEARANCE). Keep the
        // strip inside that box: a negative bottom clips cards.
        bottom={0}
        pt={2}
        zIndex={3}
        display="flex"
        flexDirection="column"
        justifyContent="flex-end"
        pointerEvents="none"
      >
        <Box
          minH={0}
          display="flex"
          flexDirection="column"
          justifyContent="flex-end"
          gap={2}
          pointerEvents="auto"
          ref={trackBottomChrome}
        >
          <TaskBrowseSearchThisAreaButton />
          <MobileTaskCarousel />
        </Box>
      </Box>

      <MobileTaskSearchSheet listHeader={<SearchResultsListTitle />} />
    </Box>
  )
}
