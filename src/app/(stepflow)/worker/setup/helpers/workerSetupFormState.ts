import type { MeWorkerSetupQuery } from '@codegen/schema'

import { dateInputValueFromIso } from '@/app/(dashboard)/profile/profileFormSchema'

import { categorySlugFromEnum } from './workerSetupCategories'

export type WorkerSetupFormState = {
  firstName: string
  lastName: string
  dateOfBirth: string
  /** Professional headline (saved to the worker `tagline` field). */
  tagline: string
  bio: string
  /** Primary trade slug ({@link workerSetupCategories}); saved as the `primaryCategory` enum. */
  primaryCategory: string
  /** Selected skill chips — the same string[] shape as the `skills` payload. */
  skills: string[]
  yearsExperience: string
  /** Qualification chips (e.g. "Gas Safe") — `qualifications` payload, max 10. */
  qualifications: string[]
  locationName: string
  locationLat: number | null
  locationLng: number | null
  travelRadiusMiles: string
  /** Portfolio item URLs — the same string[] shape as the `portfolioUrls` payload. */
  portfolioUrls: string[]
  /** How the worker shows their right to work: a share code, or a manual passport check (BE-174). */
  rightToWorkMethod: 'SHARE_CODE' | 'MANUAL_PASSPORT'
  /** Right to work share code, as typed (FE-643). Sent on Continue; never loaded back into the field. */
  shareCode: string
  /** Which tax number the worker is giving. */
  taxKind: 'NI_NUMBER' | 'UTR'
  /** The NI number or UTR, as typed. The API never sends it back. */
  taxValue: string
}

export const emptyWorkerSetupFormState = (): WorkerSetupFormState => ({
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  tagline: '',
  bio: '',
  primaryCategory: '',
  skills: [],
  yearsExperience: '',
  qualifications: [],
  locationName: '',
  locationLat: null,
  locationLng: null,
  travelRadiusMiles: '',
  portfolioUrls: [],
  rightToWorkMethod: 'SHARE_CODE',
  shareCode: '',
  taxKind: 'NI_NUMBER',
  taxValue: '',
})

function splitLegalName(legalName: string | null | undefined): {
  firstName: string
  lastName: string
} {
  const full = legalName?.trim() || ''
  if (!full) return { firstName: '', lastName: '' }
  const parts = full.split(/\s+/).filter(Boolean)
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  }
}

export function formStateFromMeWorkerSetup(
  data: MeWorkerSetupQuery['me'],
): WorkerSetupFormState {
  const profile = data.profile
  const worker = data.worker
  const fromLegal = splitLegalName(worker?.legalName)
  const fromProfile = splitLegalName(profile?.name)

  const firstName = fromLegal.firstName || fromProfile.firstName
  const lastName = fromLegal.lastName || fromProfile.lastName

  const locationLabel =
    worker?.preferredLocation?.name?.trim() ||
    worker?.preferredLocation?.address?.trim() ||
    ''
  const lat = worker?.preferredLocation?.lat
  const lng = worker?.preferredLocation?.lng

  return {
    firstName,
    lastName,
    dateOfBirth: dateInputValueFromIso(profile?.dateOfBirth),
    tagline: worker?.tagline?.trim() ?? '',
    bio: worker?.bio?.trim() ?? '',
    // BE reads are rollout-tolerant: legacy skills[0] trade labels are
    // inferred into primaryCategory and stripped from skills server-side.
    primaryCategory: categorySlugFromEnum(worker?.primaryCategory),
    skills: (worker?.skills ?? []).map((s) => s.trim()).filter(Boolean),
    qualifications: (worker?.qualifications ?? [])
      .map((q) => q.trim())
      .filter(Boolean),
    yearsExperience:
      typeof worker?.yearsExperience === 'number'
        ? String(worker.yearsExperience)
        : '',
    locationName: locationLabel,
    locationLat: typeof lat === 'number' && Number.isFinite(lat) ? lat : null,
    locationLng: typeof lng === 'number' && Number.isFinite(lng) ? lng : null,
    travelRadiusMiles:
      typeof worker?.travelRadiusMiles === 'number'
        ? String(worker.travelRadiusMiles)
        : '',
    portfolioUrls: (worker?.portfolioUrls ?? [])
      .map((url) => url.trim())
      .filter(Boolean),
    // The passport only while that check waits. After it failed, going past the
    // step must not ask for another one by itself.
    rightToWorkMethod:
      worker?.verification?.rightToWork.pendingMethod === 'MANUAL_PASSPORT'
        ? 'MANUAL_PASSPORT'
        : 'SHARE_CODE',
    shareCode: '',
    taxKind: worker?.verification?.taxDetails.kind ?? 'NI_NUMBER',
    taxValue: '',
  }
}
