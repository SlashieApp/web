'use client'

import { Box, Text } from '@chakra-ui/react'
import type { Map as MapboxMap } from 'mapbox-gl'
import { useCallback, useEffect, useSyncExternalStore } from 'react'

import {
  MAPBOX_CTRL_Z_INDEX,
  MAP_FADE_Z_INDEX,
  mapFadeOverlayCss,
  mountMapFadeOverlay,
  overlayWatermarkCss,
} from '@/app/(task)/helpers/marketplaceMap/overlay/overlay'
import {
  DESKTOP_MAP_CENTER_LEFT_INSET_PX,
  mapCenterOffsetPx,
} from '@/app/(task)/helpers/taskMap/centerOffset'
import { useIsTouchMobileDevice } from '@/app/(task)/helpers/touchMobileDevice'
import { WEB_MQ } from '@/theme/breakpoints'
import { PageContainer } from '@ui'

import {
  FINGER_POINTER_MQ,
  mapGestureHintCss,
} from '../../../helpers/mapGestures'
import { TaskAreaChip } from '../../ui/TaskAreaChip'
import {
  BELOW_TASK_LOCATION_SEARCH,
  TaskLocationAreaHalo,
  TaskLocationCentrePin,
  TaskLocationSearchBar,
} from './TaskLocationMapPicker'
import { useTaskLocationMap } from './useTaskLocationMap'

/** Whether the screen matches `query`, kept up to date. False on the server. */
function useMatches(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/**
 * Two fingers to move the map, or one. Set on a live map, as a tablet turned
 * across `lg` needs: Mapbox reads the flag at each gesture, and its class is
 * what leaves one finger to scroll the page. (Switching the handlers off and
 * on instead loses Mapbox's hint.)
 */
function setTwoFingers(map: MapboxMap, on: boolean) {
  map.setCooperativeGestures(on)
  map.getCanvasContainer().classList.toggle('mapboxgl-scrollable-page', on)
}

/** How far the create sheet's rounded top covers the map's foot below `lg`. */
export const SHEET_OVER_MAP_PX = 16

/**
 * Phones and tablets: the pin stands in the middle of the map that shows,
 * between the floating search bar (it ends 60 from the top) and the sheet
 * over the foot.
 */
const COMPACT_PIN_OFFSET: [number, number] = [0, (60 - SHEET_OVER_MAP_PX) / 2]

/** Desktop's band: the pin in the middle of it. */
const BAND_PIN_OFFSET: [number, number] = [0, 0]

/** The chip sits this far under the pin's tip, clear of its halo (64)... */
const CHIP_BELOW_PIN_PX = 76
/** ...or, on a short map, this far up from the map's foot. */
const CHIP_ABOVE_FOOT_PX = 52

export type CreateTaskLocationMapProps = {
  accessToken: string | undefined
  location: string
  locationLat: string
  locationLng: string
  onLocationChange: (value: string) => void
  onLocationLatChange: (value: string) => void
  onLocationLngChange: (value: string) => void
  /** The address where the pin now stands; empty while it is looked up. */
  onPinAddress?: (address: string) => void
  /** What workers see before accept (the town at the pin), under the pin. */
  publicArea: string
  /**
   * Later steps: on desktop a still band behind the form. Phones and tablets
   * hide the map under the form, so there it stays as it is.
   */
  collapsed: boolean
  /** Locate-me couldn't tell where the poster is (denied, off, or too slow). */
  onLocateFailed?: () => void
}

/**
 * Create-task location map. Fills its parent (on desktop the layout animates
 * the parent between the whole stage and a top band), so the one Mapbox
 * instance survives every step. The location step wears the `/search` look,
 * with "Workers will see: {area}" under the pin; the band wears the
 * task-detail fade and stops taking gestures. The style, pin, halo, search
 * bar, chip and locate-me are shared with Edit task's map (FE-356).
 */
export function CreateTaskLocationMap({
  accessToken,
  location,
  locationLat,
  locationLng,
  onLocationChange,
  onLocationLatChange,
  onLocationLngChange,
  onPinAddress,
  publicArea,
  collapsed,
  onLocateFailed,
}: CreateTaskLocationMapProps) {
  const hideZoomControls = useIsTouchMobileDevice()
  // Desktop (`lg`): the same split search uses for its centre offset.
  const web = useMatches(WEB_MQ)
  const finger = useMatches(FINGER_POINTER_MQ)
  // Below `lg` the map is at the top of a page that scrolls under a finger.
  const twoFingers = finger && !web
  // The location step on desktop: the pin sits where /search draws its
  // centre, in the open map beside the card. The band centres it.
  const band = collapsed && web
  const centerOffset = !web
    ? COMPACT_PIN_OFFSET
    : band
      ? BAND_PIN_OFFSET
      : mapCenterOffsetPx(DESKTOP_MAP_CENTER_LEFT_INSET_PX)
  const [offsetX, offsetY] = centerOffset

  const {
    attachMapContainer,
    mapRef,
    mapReady,
    onLocationInputChange,
    commitLocationQuery,
    locate,
    locating,
  } = useTaskLocationMap({
    accessToken,
    location,
    locationLat,
    locationLng,
    onLocationChange,
    onLocationLatChange,
    onLocationLngChange,
    onPinAddress,
    onLocateFailed,
    centerOffset,
    // Made with it on, so that Mapbox builds its hint, then set for this
    // screen before the map is first touched.
    mapOptions: { cooperativeGestures: true },
    onMapCreated: (map) => {
      setTwoFingers(map, twoFingers)
      mountMapFadeOverlay(map.getContainer())
    },
  })

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    for (const handler of [
      map.dragPan,
      map.scrollZoom,
      map.boxZoom,
      map.dragRotate,
      map.keyboard,
      map.doubleClickZoom,
      map.touchZoomRotate,
      map.touchPitch,
    ]) {
      if (band) handler.disable()
      else handler.enable()
    }
  }, [band, mapReady, mapRef])

  useEffect(() => {
    const map = mapRef.current
    if (map) setTwoFingers(map, twoFingers)
  }, [twoFingers, mapRef])

  const token = accessToken?.trim()

  if (!token) {
    return (
      <Box
        position="relative"
        w="full"
        h="full"
        bg="bg.surface"
        display="flex"
        alignItems="center"
        justifyContent="center"
        px={6}
      >
        <Text color="text.muted" fontSize="sm" textAlign="center">
          Set{' '}
          <Text as="span" fontWeight={500} color="text.default">
            NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
          </Text>{' '}
          to pick a location on the map.
        </Text>
      </Box>
    )
  }

  return (
    <Box
      position="relative"
      w="full"
      h="full"
      overflow="hidden"
      isolation="isolate"
      bg="bg.subtle"
      css={{
        // Search's white wash is for the list beside the map. Above the form
        // on phones and tablets the map is short, and stays clear.
        ...mapFadeOverlayCss(web && !band ? 'search' : 'taskDetail'),
        ...overlayWatermarkCss(),
        ...mapGestureHintCss(MAP_FADE_Z_INDEX + 2),
        // Zoom buttons sit under the floating search field on phone/tablet.
        '& .mapboxgl-ctrl-top-right': {
          top: { base: BELOW_TASK_LOCATION_SEARCH, lg: 0 },
          display: band || hideZoomControls ? 'none' : undefined,
        },
      }}
    >
      {/* `.mapboxgl-map` forces `position: relative`, so size explicitly. */}
      <Box
        ref={attachMapContainer}
        position="absolute"
        inset={0}
        w="full"
        h="full"
        aria-hidden
      />

      <Box
        position="absolute"
        inset={0}
        zIndex={MAP_FADE_Z_INDEX + 1}
        pointerEvents="none"
        aria-hidden
      >
        {band ? null : <TaskLocationAreaHalo offset={centerOffset} />}
        <TaskLocationCentrePin offset={centerOffset} />
      </Box>

      {band ? null : (
        // A row as wide as the map, moved with the pin, so the chip centres
        // under it. Touches go through to the map.
        <Box
          position="absolute"
          insetX={0}
          top={`min(calc(50% + ${offsetY + CHIP_BELOW_PIN_PX}px), calc(100% - ${CHIP_ABOVE_FOOT_PX}px))`}
          transform={`translateX(${offsetX}px)`}
          zIndex={MAP_FADE_Z_INDEX + 1}
          display="flex"
          justifyContent="center"
          px={4}
          pointerEvents="none"
        >
          <TaskAreaChip area={publicArea} boxShadow="e1" />
        </Box>
      )}

      {band ? null : (
        <Box
          position="absolute"
          top={3}
          left={0}
          right={0}
          zIndex={MAPBOX_CTRL_Z_INDEX + 1}
          pointerEvents="none"
        >
          <PageContainer>
            <Box maxW={{ lg: '420px' }} pointerEvents="auto">
              <TaskLocationSearchBar
                value={location}
                onChange={onLocationInputChange}
                onSearch={commitLocationQuery}
                onLocate={() => void locate()}
                locating={locating}
              />
            </Box>
          </PageContainer>
        </Box>
      )}
    </Box>
  )
}
