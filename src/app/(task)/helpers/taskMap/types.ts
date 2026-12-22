import type { SearchThisAreaButtonProps } from '../../components/ui/SearchThisAreaButton'
import type { TaskMapCopy } from './taskMapCopy'

export type TaskMapTask = {
  id: string
  title: string
  description?: string | null
  category?: string | null
  location?: string | null
  locationLat?: number | null
  locationLng?: number | null
  /** Shown on the map pin (e.g. £65 — or the worker's first name for person pins). */
  priceLabel?: string | null
  /** Short line for popup (e.g. budget). */
  detailLine?: string | null
  /** Distance from the active browse reference (e.g. "2.1 miles away"). */
  distanceLabel?: string | null
  /**
   * Pin appearance. `price` (default) renders the classic price pill;
   * `person` renders an avatar chip + label for worker search results.
   */
  pinKind?: 'price' | 'person'
  /** Avatar for `person` pins; initials fall back from `title`. */
  avatarUrl?: string | null
}

/**
 * The approximate area of one task on the detail map (FE-472): a circle of
 * `radiusM` metres around the task's `location` as the API returned it (the
 * fixed public point), and the zoom that fits it in its window. No pin.
 */
export type TaskMapApproxZone = {
  taskId: string
  lat: number
  lng: number
  radiusM: number
  zoom: number
}

/** Tasks at one spot that cannot split; `x`/`y` are map-container px. */
export type TaskMapStack = { taskIds: string[]; x: number; y: number }

export type TaskMapPropsSnapshot = {
  accessToken: string | undefined
  /** The map's own words, in the reader's language. */
  copy: TaskMapCopy
  centerLat: number
  centerLng: number
  radiusMiles: number
  /** See `TaskMapProps.searchCoverageMiles`. */
  searchCoverageMiles?: number | null
  tasks: TaskMapTask[]
  visible?: boolean
  tasksLoaded?: boolean
  leftViewportPadding?: number
  onSearchThisAreaConfirm?: (lat: number, lng: number, zoom: number) => void
  searchAreaButtonLeftInset?: string
  searchAreaButtonPosition?: 'top' | 'bottom'
  searchAreaButtonOffsetX?: string
  onMapClick?: () => void
  onReadyChange?: (ready: boolean) => void
  onCenterChange?: (lat: number, lng: number) => void
  selectedTaskId?: string | null
  /** Bumps when the same task is selected again so the map can redraw the route. */
  selectedTaskSelectionToken?: number
  /** Bumps to fly back to the search centre even when it has not changed. */
  recenterToken?: number
  /** See `TaskMapProps.onSelectTask`. */
  onSelectTask?: (taskId: string | null) => void
  /** Opens (or, with null, closes) the list for a cluster that cannot split. */
  onOpenTaskStack?: (stack: TaskMapStack | null) => void
  onSearchThisAreaUiChange?: (ui: SearchThisAreaButtonProps) => void
  onNavRoutePresentingChange?: (presenting: boolean) => void
  /**
   * When false, selecting a pin does not draw the driving nav route (worker
   * pins sit at approximate service-area locations — a turn-by-turn route
   * would imply a precision we do not have). Defaults to true.
   */
  navRouteEnabled?: boolean
  effectiveSearchRadiusMiles: number
  themeMode: 'light' | 'dark'
  logoPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  /**
   * Browse keeps the search-center camera + list offset. Detail frames the
   * selected task with `viewPadding` (top-right on desktop).
   */
  cameraMode?: 'browse' | 'detail'
  /** Mapbox padding used when `cameraMode` is `detail`. */
  viewPadding?: {
    top?: number
    right?: number
    bottom?: number
    left?: number
  }
  /** Hide the search-centre marker (direct task-detail loads). */
  showReferenceMarker?: boolean
  /** See `TaskMapProps.referenceLabel`. */
  referenceLabel?: string
  /**
   * `all` — every task pin (browse).
   * `solo` — only the selected task pin.
   * `none` — no price pins (approximate zone-only).
   */
  taskPinMode?: 'all' | 'solo' | 'none'
  /**
   * When false, ignore map-background clicks and the search-this-area prompt
   * (task-detail handoff). Defaults to true.
   */
  mapInteractions?: boolean
  /**
   * Task detail, approximate viewers: draw a circle (and frame it) instead of
   * a pin. Only on `cameraMode: 'detail'`; it never draws a route, the
   * search-centre marker or a pin for that task.
   */
  approxZone?: TaskMapApproxZone | null
}
