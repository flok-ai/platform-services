import { z } from 'zod'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'

const tokenCount = z.number().int().min(0).max(2147483647).nullable()
const usageSchema = z.strictObject({
  inputTokens: tokenCount,
  outputTokens: tokenCount,
  cacheReadInputTokens: tokenCount,
  cacheWriteInputTokens: tokenCount,
})

const stopSignalSchema = z.enum([
  'credits_exhausted',
  'auth_failed',
  'turn_limit_reached',
  'context_exceeded',
])

export const stepFailureCauseSchema = z.enum([
  'precondition_failed',
  'timed_out',
  ...stopSignalSchema.options,
  'unclassified',
])
export type StepFailureCause = z.infer<typeof stepFailureCauseSchema>

export const stepReportRequestSchema = z.strictObject({
  startedAt: utcInstantSchema,
  finishedAt: utcInstantSchema,
  exitCode: z.number().int().min(0).max(255),
  usage: usageSchema.nullable(),
  stopSignal: stopSignalSchema.nullish(),
}).refine(({ startedAt, finishedAt }) => {
  // Compare whole seconds first, then fractions at the same precision.
  const [start, startFraction = ''] = startedAt.slice(0, -1).split('.')
  const [finish, finishFraction = ''] = finishedAt.slice(0, -1).split('.')
  const startSecond = start!.padEnd(19, ':00')
  const finishSecond = finish!.padEnd(19, ':00')
  if (startSecond !== finishSecond) {
    return finishSecond > startSecond
  }
  const precision = Math.max(startFraction.length, finishFraction.length)
  return finishFraction.padEnd(precision, '0') >= startFraction.padEnd(precision, '0')
}, {
  path: ['finishedAt'],
  message: 'Must be at or after startedAt',
})

export type StepReportRequest = z.infer<typeof stepReportRequestSchema>

export const stepReportResponseSchema = z.strictObject({
  stepId: uuidSchema,
  model: z.string().nullable(),
  costUsd: z.number().nonnegative().nullable(),
  cause: stepFailureCauseSchema.nullable(),
})
