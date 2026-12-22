'use client'

import { Box, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import { useUserStore } from '@/app/(auth)/store/user'
import { workerSetupHref } from '@/app/(stepflow)/worker/setup/helpers/workerSetupHref'
import { useI11n } from '@/i18n/useI11n'
import { useCreateTaskHref } from '@/utils/taskHandoff'
import {
  Button,
  Link,
  SpotIllustration,
  type SpotIllustrationVariant,
} from '@ui'

import bag from '../i11n.json'

/** Someone with a worker profile is never asked to become a worker. */
export function useIsWorker(): boolean {
  return useUserStore((state) => Boolean(state.me?.worker))
}

/**
 * What Search and Find workers say when there is nothing to list (FE-697): the
 * line art, one title, one sentence, then what to do next. It draws no surface,
 * so it sits in a card over the map and straight on the page elsewhere.
 */
export function EmptyArea({
  art,
  title,
  body,
  children,
}: {
  /** Only where nobody has been yet; a search that matches nothing has none. */
  art?: SpotIllustrationVariant
  title: string
  body: string
  /** The buttons. */
  children: ReactNode
}) {
  return (
    <Stack align="center" textAlign="center" gap={5} w="full">
      {art ? (
        // The drawing ends 14 above its own box: pull the title up to it.
        <Box mb={-3}>
          <SpotIllustration variant={art} width={120} />
        </Box>
      ) : null}
      <Stack align="center" gap={1.5}>
        <Heading
          as="h2"
          fontSize={{ base: 'xl', md: '2xl' }}
          color="text.default"
          textWrap="balance"
        >
          {title}
        </Heading>
        <Text
          fontSize="sm"
          color="text.muted"
          maxW="22rem"
          lineHeight="tall"
          textWrap="pretty"
        >
          {body}
        </Text>
      </Stack>
      {children}
    </Stack>
  )
}

/**
 * Be the first: Post a task, and Become a worker for anyone who is not one yet
 * (Ryan, 22 Dec 2026). The two share a row, and stack where they don't fit.
 */
export function BeFirstActions() {
  const t = useI11n(bag)
  const createTaskHref = useCreateTaskHref()
  const isWorker = useIsWorker()

  return (
    <Flex
      w={isWorker ? 'auto' : 'full'}
      maxW="22rem"
      wrap="wrap"
      gap={2}
      css={{ '& > *': { flex: '1 1 auto' } }}
    >
      <Button asChild>
        <Link href={createTaskHref} _hover={{ textDecoration: 'none' }}>
          {t.postTask}
        </Link>
      </Button>
      {isWorker ? null : (
        <Button asChild variant="secondary">
          <Link href={workerSetupHref()} _hover={{ textDecoration: 'none' }}>
            {t.becomeWorker}
          </Link>
        </Button>
      )}
    </Flex>
  )
}
