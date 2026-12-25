'use client'

import { Box, Flex, HStack, Heading, Stack, Text } from '@chakra-ui/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { AccountAuthGate } from '@/app/(dashboard)/components/layout/AccountAuthGate'
import { useAccountOrders } from '@/app/(dashboard)/helpers/useAccountOrders'
import { useMyQuotes } from '@/app/(dashboard)/helpers/useMyQuotes'
import { useMyRequests } from '@/app/(dashboard)/helpers/useMyRequests'
import { rememberListHref } from '@/app/(task)/helpers/openTaskDetailFromBrowse'
import { useLocalizedHref } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { EVENTS, capture } from '@/utils/analytics'
import { MY_TASKS_HREF } from '@/utils/appRoutes'
import { buildTaskFilter } from '@/utils/taskListQuery'
import { usePlaceMemory } from '@/utils/usePlaceMemory'
import { PageBleed } from '@ui'

import { buildMyTasksHub } from '../helpers/myTasksHub'
import {
  EMPTY_MY_TASKS_QUERY,
  type MyTasksQuery,
  activeFilterCount,
  countHubRows,
  filterHubByRole,
  hubCategoryOptions,
  hubHasBothRoles,
  myTasksQueryString,
  parseMyTasksQuery,
} from '../helpers/myTasksHubFilters'
import { quoteBlocker } from '../helpers/quoteBlocker'
import { useMyTaskCategories } from '../helpers/useMyTaskCategories'
import bag from '../i11n.json'
import { MY_TASKS_VIEWS, getMyTasksView } from '../views'
import { MyTasksFilters } from './ui/MyTasksFilters'
import { MY_TASKS_RAIL_W, MyTasksFiltersRail } from './ui/MyTasksFiltersRail'
import { MyTasksList } from './ui/MyTasksList'
import { MyTasksQuoteBlocker } from './ui/MyTasksQuoteBlocker'

/** The gap between the rail and the list. */
const RAIL_GAP = '2rem'

/**
 * My Tasks hub at `/tasks` (views/README.md), like Uber's Activity screen:
 * your posted tasks and quotes in Upcoming, Open and Past, in the page
 * container (the header's width, FE-453), under a "Before
 * you can quote" strip when something blocks a worker from quoting. Search,
 * Show (posted or quoted) and Category are kept in the URL
 * (`?q=&category=&role=`) and shared by both filter layouts: from `lg` up an
 * always-open rail left of the list (`MyTasksFiltersRail`), below it the
 * filter icon by the title with its drawer (`MyTasksFilters`). Each layout
 * hides itself with CSS, so resizing keeps the filters.
 */
export function MyTasksScreen() {
  const t = useI11n(bag)
  const router = useRouter()
  const localize = useLocalizedHref()
  const searchParams = useSearchParams()
  const trackedRef = useRef(false)

  const [query, setQuery] = useState<MyTasksQuery>(() =>
    parseMyTasksQuery(searchParams),
  )

  const applyQuery = useCallback(
    (next: MyTasksQuery) => {
      setQuery(next)
      router.replace(`${localize(MY_TASKS_HREF)}${myTasksQueryString(next)}`, {
        scroll: false,
      })
    },
    [localize, router],
  )

  // Task detail's Back returns to this view (FE-210).
  useEffect(() => {
    rememberListHref('tasks', `${MY_TASKS_HREF}${myTasksQueryString(query)}`)
  }, [query])

  const me = useUserStore((s) => s.me)
  const blocker = quoteBlocker(me)
  const requests = useMyRequests()
  const quotes = useMyQuotes()
  const orders = useAccountOrders()
  const categoryCodes = useMyTaskCategories()

  const listVariables = useMemo(() => {
    const filter = buildTaskFilter({
      search: query.q,
      category: query.category,
    })
    return filter ? { filter } : undefined
  }, [query.category, query.q])
  const filteredRequests = useMyRequests(listVariables)
  const filteredQuotes = useMyQuotes(listVariables)

  const userId = requests.me?.id ?? quotes.me?.id ?? orders.me?.id
  const allSections = useMemo(
    () =>
      buildMyTasksHub({
        posted: requests.postedTasks,
        sentQuotes: quotes.sentQuotes,
        orders: orders.orders,
        userId,
      }),
    [orders.orders, quotes.sentQuotes, requests.postedTasks, userId],
  )
  const visibleSections = useMemo(() => {
    const searched = listVariables
      ? buildMyTasksHub({
          posted: filteredRequests.postedTasks,
          sentQuotes: filteredQuotes.sentQuotes,
          orders: orders.orders,
          userId,
        })
      : allSections
    return filterHubByRole(searched, query.role)
  }, [
    allSections,
    filteredQuotes.sentQuotes,
    filteredRequests.postedTasks,
    listVariables,
    orders.orders,
    query.role,
    userId,
  ])

  const hasTasks = countHubRows(allSections) > 0
  const visibleCount = countHubRows(visibleSections)
  const firstLoad =
    !hasTasks && (requests.loading || quotes.loading || orders.loading)
  const searchLoading =
    Boolean(listVariables) &&
    (filteredRequests.loading || filteredQuotes.loading)
  const failed =
    requests.failed ||
    quotes.failed ||
    orders.failed ||
    (Boolean(listVariables) &&
      (filteredRequests.failed || filteredQuotes.failed))
  const filtered = activeFilterCount(query) > 0
  const config =
    MY_TASKS_VIEWS[
      getMyTasksView({
        hasTasks,
        hasMatches: visibleCount > 0,
        loading: firstLoad || searchLoading,
        failed,
        filtered,
        hasWorkerProfile: Boolean(me?.worker),
      })
    ]
  // From `lg` up, the first load keeps the rail's room so the list does not
  // jump right when the rail appears. A message with nothing to filter
  // (no tasks, a failed load) has no rail and uses the full width.
  const railRoom = !config.search && config.body === 'skeleton'
  // A place is only right with every list's rows in: one that comes later moves
  // the others, and Try again brings back one that failed.
  const missing = [
    requests,
    quotes,
    orders,
    filteredRequests,
    filteredQuotes,
  ].filter((list) => !list.hasData)
  const placeRef = usePlaceMemory({
    ready: config.body !== 'skeleton' && !missing.some((list) => list.loading),
    failed: config.message === 'error' || missing.some((list) => list.failed),
  })

  // What the search or filter found. Empty while it loads.
  let announced = ''
  if (!searchLoading) {
    if (config.message === 'noMatches') announced = t.views.noMatches.title
    else if (config.body === 'groups') {
      announced = formatMessage(
        visibleCount === 1 ? t.filters.resultCountOne : t.filters.resultCount,
        { count: visibleCount },
      )
    }
  }

  const categories = useMemo(
    () => hubCategoryOptions(categoryCodes.hubTaskCategories),
    [categoryCodes.hubTaskCategories],
  )
  const showRole = hubHasBothRoles(allSections)

  const onMountRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || trackedRef.current) return
    trackedRef.current = true
    capture(EVENTS.my_tasks_view)
  }, [])

  const onRetry = useCallback(() => {
    void requests.refetch()
    void quotes.refetch()
    void filteredRequests.refetch()
    void filteredQuotes.refetch()
    void orders.refetch()
    void categoryCodes.refetch()
  }, [
    categoryCodes,
    filteredQuotes,
    filteredRequests,
    orders,
    quotes,
    requests,
  ])

  const clearAll = useCallback(
    () => applyQuery(EMPTY_MY_TASKS_QUERY),
    [applyQuery],
  )

  return (
    <AccountAuthGate insideShell>
      <PageBleed
        ref={onMountRef}
        // White, as Home's sections are (FE-560).
        bg="bg.surface"
        minH="100%"
        contentProps={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          py: { base: 4, md: 6 },
        }}
      >
        <span hidden ref={placeRef} />
        <Stack gap={1}>
          <HStack justify="space-between" align="center" gap={3}>
            <Heading
              as="h1"
              // One step above the section names (FE-532 item 8): 24 on 30.
              textStyle="heading-lg"
              color="text.default"
              minW={0}
            >
              {t.title}
            </Heading>
            {config.search ? (
              <MyTasksFilters
                query={query}
                categories={categories}
                showRole={showRole}
                onApply={applyQuery}
              />
            ) : null}
          </HStack>
          {config.message === 'empty' && !hasTasks ? (
            <Text fontSize="sm" color="text.muted" lineHeight="1.5">
              {t.description}
            </Text>
          ) : null}
        </Stack>

        <Flex
          direction={{ base: 'column', lg: 'row' }}
          align={{ base: 'stretch', lg: 'flex-start' }}
          gap={{ base: 4, lg: RAIL_GAP }}
        >
          {config.search ? (
            <MyTasksFiltersRail
              query={query}
              categories={categories}
              showRole={showRole}
              onChange={applyQuery}
            />
          ) : null}
          {railRoom ? (
            <Box
              display={{ base: 'none', lg: 'block' }}
              w={MY_TASKS_RAIL_W}
              flexShrink={0}
            />
          ) : null}

          <Stack gap={4} flex={{ lg: 1 }} minW={0}>
            {blocker ? <MyTasksQuoteBlocker blocker={blocker} /> : null}

            {/* Always here, so that what changes in it is read out. */}
            <Text srOnly aria-live="polite">
              {announced}
            </Text>
            <MyTasksList
              config={config}
              busy={searchLoading}
              sections={visibleSections}
              filtered={filtered}
              failed={failed}
              onRetry={onRetry}
              onClearFilters={clearAll}
            />
          </Stack>
        </Flex>
      </PageBleed>
    </AccountAuthGate>
  )
}
