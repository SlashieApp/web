'use client'

import { Skeleton, Text } from '@chakra-ui/react'

import { useI11n } from '@/i18n/useI11n'

import { useTaskBrowseData } from '../../../context/TaskBrowseProvider'
import { formatTasksListTitle } from '../../helpers/searchResultsListTitle'
import bag from '../../i11n.json'

/** /search list heading: “24 tasks near London”, or “100+” with more pages. */
export function SearchResultsListTitle() {
  const t = useI11n(bag)
  const {
    filteredSorted,
    isInitialTasksLoad,
    hasMoreTasks,
    referenceLocation,
  } = useTaskBrowseData()

  if (isInitialTasksLoad) {
    return <Skeleton h="18px" w="11rem" borderRadius="md" flexShrink={0} />
  }

  const title = formatTasksListTitle(
    filteredSorted.length,
    referenceLocation.label,
    t,
    hasMoreTasks,
  )

  // One line (FE-622): a long address ends in an ellipsis at the column's
  // edge, not a few pixels short of it or on a second line. The full text
  // stays in the tooltip and for screen readers.
  return (
    <Text
      as="h2"
      title={title}
      fontSize="sm"
      fontWeight={500}
      color="text.default"
      letterSpacing="-0.01em"
      flexShrink={0}
      minW={0}
      maxW="full"
      lineClamp={1}
      px={0.5}
    >
      {title}
    </Text>
  )
}
