import type { ApolloClient } from '@apollo/client'
import type {
  FinalizeAvatarUploadMutation,
  FinalizeAvatarUploadMutationVariables,
} from '@codegen/schema'

import FinalizeAvatarUpload from '@/app/(dashboard)/profile/graphql/FinalizeAvatarUpload.gql'
import { isHeicFile } from '@/utils/heicPhoto'
import { uploadImageBytes } from '@/utils/imageUpload'

// The API's limit (apollo `MAX_UPLOAD_BYTES`, FE-425): the copy says 15 MB too.
export const AVATAR_MAX_BYTES = 15 * 1024 * 1024
/** Long edge, in px, of a stored profile photo (the API's size). */
export const AVATAR_MAX_EDGE = 1024
export const AVATAR_ACCEPTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
] as const

export type AvatarFileProblem = 'type' | 'size'

/**
 * Why a picked file can't be a profile photo (callers word it), or null. A
 * HEIC counts by its name too, since some browsers leave its type empty.
 */
export function validateAvatarFile(file: File): AvatarFileProblem | null {
  if (
    !AVATAR_ACCEPTED_TYPES.includes(file.type as never) &&
    !isHeicFile(file)
  ) {
    return 'type'
  }
  if (file.size > AVATAR_MAX_BYTES) return 'size'
  return null
}

export type SavedAvatar = FinalizeAvatarUploadMutation['finalizeAvatarUpload']

/**
 * Uploads `file` (shrunk to a JPEG, then `createImageUpload` and a PUT) and
 * makes it the signed-in user's avatar with `finalizeAvatarUpload`, which
 * saves it as a metadata-free JPEG and sets `avatarUrl`. Returns the updated
 * user.
 */
export async function uploadProfileAvatar(
  client: ApolloClient,
  file: File,
): Promise<SavedAvatar> {
  const uploadKey = await uploadImageBytes(client, file, AVATAR_MAX_EDGE, {
    flow: 'profile_update',
    action: 'uploadProfileAvatar',
    url_or_operation: 'profile_avatar_put',
  })
  const { data } = await client.mutate<
    FinalizeAvatarUploadMutation,
    FinalizeAvatarUploadMutationVariables
  >({
    mutation: FinalizeAvatarUpload,
    variables: { uploadKey },
  })
  const saved = data?.finalizeAvatarUpload
  if (!saved) throw new Error('Could not save your photo. Please try again.')
  return saved
}
