'use client'

import { useApolloClient } from '@apollo/client/react'
import type {
  AskAiAboutTaskMutation,
  AskAiAboutTaskMutationVariables,
} from '@codegen/schema'
import type { UseFormReturn } from 'react-hook-form'

import { askAiDrafts } from '@/content/askAi/askAiChat'
import AskAiAboutTask from '@/content/askAi/graphql/AskAiAboutTask.gql'
import { type AskAiState, useAskAi } from '@/content/askAi/useAskAi'
import { richTextForEditor, richTextToPlain } from '@/ui/RichText/richText'

import type { CreateTaskFormFieldValues } from '../createTaskFormSchema'

/**
 * Ask AI about the task in the form (FE-769). It is sent the title, the
 * description and the categories, and nothing else of the form: not the
 * address, the budget or the photos.
 */
export function useTaskAskAi({
  getValues,
  setValue,
}: Pick<
  UseFormReturn<CreateTaskFormFieldValues>,
  'getValues' | 'setValue'
>): AskAiState {
  const apollo = useApolloClient()
  return useAskAi({
    answer: async (question, history, language) => {
      const { title, description, categories } = getValues()
      const { data } = await apollo.mutate<
        AskAiAboutTaskMutation,
        AskAiAboutTaskMutationVariables
      >({
        mutation: AskAiAboutTask,
        variables: {
          input: {
            question,
            history,
            language,
            title,
            description: richTextToPlain(description),
            categories,
          },
        },
        fetchPolicy: 'no-cache',
      })
      if (!data) throw new Error('askAiAboutTask returned nothing')
      const { text, suggestions, ...fields } = data.askAiAboutTask
      return { text, suggestions, drafts: askAiDrafts(fields) }
    },
    apply: ({ field, text }) => {
      if (field === 'message') return null
      const before = getValues(field)
      const put = (value: string) =>
        setValue(field, value, { shouldValidate: true, shouldDirty: true })
      put(field === 'description' ? richTextForEditor(text) : text)
      return () => put(before)
    },
  })
}
