'use client'

import { useQuery } from '@apollo/client/react'
import type { AskAiEnabledQuery } from '@codegen/schema'

import { useUserStore } from '@/app/(auth)/store/user'
import { useAccountHasPro } from '@/content/pro/useAccountHasPro'

import { type AskAiViewName, getAskAiView } from './askAiView'
import AskAiEnabled from './graphql/AskAiEnabled.gql'

/** Ask AI for the signed-in account. An API that doesn't answer is "off". */
export function useAskAiView(): AskAiViewName {
  const signedIn = useUserStore((state) => Boolean(state.me))
  const hasPro = useAccountHasPro()
  const { data } = useQuery<AskAiEnabledQuery>(AskAiEnabled, {
    skip: !signedIn,
  })
  return getAskAiView({ enabled: data?.askAiEnabled, signedIn, hasPro })
}
