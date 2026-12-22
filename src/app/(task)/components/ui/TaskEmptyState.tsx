'use client'

import { Heading, Stack, Text } from '@chakra-ui/react'

import { useI11n } from '@/i18n/useI11n'
import { useCreateTaskHref } from '@/utils/taskHandoff'
import { Button, Card, Link } from '@ui'

import { useTaskBrowseData } from '../../context/TaskBrowseProvider'
import bag from '../i11n.json'

/**
 * Empty-state card for the task browse experience. Two different things look
 * empty (FE-675): a search or filter that matches nothing, which can be
 * cleared, and no open tasks at all. Search covers everywhere, nearest first,
 * so with nothing typed or filtered it is always the second one: the card says
 * so and offers Post a task instead of blaming the search.
 * Initial load uses {@link TaskCard} with `loading` in the list and carousel.
 */
export function TaskEmptyState() {
  const t = useI11n(bag)
  const { activeFilterTags, clearAllBrowseFilters } = useTaskBrowseData()
  const createTaskHref = useCreateTaskHref()
  const filtered = activeFilterTags.length > 0

  return (
    <Card
      w="full"
      mx="auto"
      maxW="full"
      p={{ base: 6, md: 7 }}
      borderWidth={0}
      boxShadow="e3"
      pointerEvents="auto"
    >
      <Stack gap={4} align="center" textAlign="center">
        <Stack gap={1}>
          <Heading size="md" color="text.default">
            {filtered ? t.emptyTitle : t.noTasksTitle}
          </Heading>
          <Text fontSize="sm" color="text.muted">
            {filtered ? t.emptyDescription : t.noTasksDescription}
          </Text>
        </Stack>
        {filtered ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={clearAllBrowseFilters}
          >
            {t.clearFilters}
          </Button>
        ) : (
          <Button asChild variant="secondary" size="sm">
            <Link href={createTaskHref} _hover={{ textDecoration: 'none' }}>
              {t.postTask}
            </Link>
          </Button>
        )}
      </Stack>
    </Card>
  )
}
