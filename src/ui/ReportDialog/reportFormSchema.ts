import { z } from 'zod'

/** Matches BE-40 `CreateReportInput.reason`. */
export const REPORT_REASON_VALUES = [
  'SPAM',
  'HARASSMENT',
  'ILLEGAL_OR_PROHIBITED',
  'SCAM',
  'OTHER',
] as const

export type ReportReasonValue = (typeof REPORT_REASON_VALUES)[number]

export type ReportTargetKind = 'task' | 'worker' | 'user' | 'review' | 'message'

/** The most the API takes (`REPORT_DETAILS_TOO_LONG`); the box stops there. */
export const REPORT_DETAILS_MAX = 2000

export const reportFormSchema = z.object({
  reason: z.enum(REPORT_REASON_VALUES, {
    error: 'Choose a reason.',
  }),
  details: z.string().trim().max(REPORT_DETAILS_MAX),
})

export type ReportFormValues = z.infer<typeof reportFormSchema>
