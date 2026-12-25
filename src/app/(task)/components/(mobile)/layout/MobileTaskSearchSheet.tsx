'use client'

import { Stack } from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'

import { useI11n } from '@/i18n/useI11n'
import { COMPACT_MQ } from '@/theme/breakpoints'
import { useMatches } from '@/utils/useMatches'
import { isGoingBack } from '@/utils/usePlaceMemory'
import { Drawer, FormStack } from '@ui'

import { TaskList } from '../../(web)/layout/TaskList'
import { useTaskBrowseLayout } from '../../../context/TaskBrowseProvider'
import { rememberListOpen } from '../../../helpers/openTaskDetailFromBrowse'
import bag from '../../i11n.json'
import { TaskSearch } from '../../ui/TaskSearch'
import { TaskSearchFilters } from '../../ui/TaskSearchFilters'

/** Drawn afresh each time the sheet opens. */
function SearchSheetContent({
  listHeader,
  onOpenTask,
}: {
  listHeader?: ReactNode
  onOpenTask: () => void
}) {
  // Back opened it, not a tap on the search: they were in the list, so the
  // field leaves the keyboard down.
  const [byBack] = useState(isGoingBack)

  return (
    <Stack gap={3} flex={1} minH={0}>
      {/* The search and its filters are fields of a form (FE-481): the frame
          puts 24 under the title, the search is a field (48), like the
          Date and Budget fields under it, and the two are `fieldGap` (20)
          apart. */}
      <FormStack>
        <TaskSearch mode="input" autoFocus={!byBack} asField />
        <TaskSearchFilters />
      </FormStack>
      <TaskList header={listHeader} onOpenTask={onOpenTask} scrollsWithSheet />
    </Stack>
  )
}

/**
 * Mobile task search (FE-201): a full-height gesture sheet with the search
 * field, Date / Budget chips and results nearest first. Closing keeps the
 * filter applied to the carousel and map pins. Tapping a card closes the
 * sheet and opens the task (FE-263); Back from that task has the sheet open
 * again, at the same place in the list (FE-746).
 */
export function MobileTaskSearchSheet({
  listHeader,
}: {
  listHeader?: ReactNode
}) {
  const t = useI11n(bag)
  const { isFilterOpen, setIsFilterOpen } = useTaskBrowseLayout()
  // Search dual-mounts this under `display: none` at `lg`, but `@ui` Drawer
  // portals to `document.body`, so CSS hiding does not apply. Only open below
  // `lg`, and never before the browser has said how wide the window is.
  const showMobileSheet = useMatches(COMPACT_MQ)

  if (!showMobileSheet) return null

  return (
    <Drawer
      open={isFilterOpen}
      onOpenChange={(open) => {
        setIsFilterOpen(open)
        if (!open) rememberListOpen(false)
      }}
      title={t.searchSheetTitle}
      placement="bottom"
      size="full"
      openOnArrival
    >
      <SearchSheetContent
        listHeader={listHeader}
        onOpenTask={() => setIsFilterOpen(false)}
      />
    </Drawer>
  )
}
