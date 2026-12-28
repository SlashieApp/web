'use client'

import { useApolloClient } from '@apollo/client/react'
import type {
  AskAiAboutThreadMutation,
  AskAiAboutThreadMutationVariables,
} from '@codegen/schema'
import { useRef } from 'react'

import { AskAiButton } from '@/content/askAi/AskAiButton'
import { AskAiPanel } from '@/content/askAi/AskAiPanel'
import { askAiDrafts } from '@/content/askAi/askAiChat'
import AskAiAboutThread from '@/content/askAi/graphql/AskAiAboutThread.gql'
import { useAskAi } from '@/content/askAi/useAskAi'
import { useAskAiView } from '@/content/askAi/useAskAiView'

import { rowPx } from '../helpers/messagesFrame'

/**
 * Ask AI about this conversation (FE-769), above the message box. The API
 * reads the messages itself. What it writes goes in the box: only Send sends.
 */
export function ThreadAskAi({
  threadId,
  onMessage,
  messageBox,
}: {
  threadId: string
  onMessage: (text: string) => void
  /** Where the focus goes once a message is in the box. */
  messageBox: () => HTMLElement | null
}) {
  const apollo = useApolloClient()
  // Closing without a message goes back to the button that opened it.
  const wrote = useRef(false)
  const askAi = useAskAi({
    answer: async (question, history, language) => {
      const { data } = await apollo.mutate<
        AskAiAboutThreadMutation,
        AskAiAboutThreadMutationVariables
      >({
        mutation: AskAiAboutThread,
        variables: { input: { threadId, question, history, language } },
        fetchPolicy: 'no-cache',
      })
      if (!data) throw new Error('askAiAboutThread returned nothing')
      const { text, message, suggestions } = data.askAiAboutThread
      return { text, suggestions, drafts: askAiDrafts({ message }) }
    },
    apply: ({ text }) => {
      onMessage(text)
      wrote.current = true
      askAi.setOpen(false)
      return null
    },
  })
  return (
    <>
      <AskAiButton
        view={useAskAiView()}
        about="thread"
        onOpen={() => {
          wrote.current = false
          askAi.setOpen(true)
        }}
        px={rowPx(3)}
        pt={2}
      />
      <AskAiPanel
        about="thread"
        state={askAi}
        finalFocusEl={() => (wrote.current ? messageBox() : null)}
      />
    </>
  )
}
