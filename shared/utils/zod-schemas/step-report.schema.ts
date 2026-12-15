import { assessmentSchema } from './run.schema.ts'
import { z } from 'zod'
import { STEP_FAILURE_CAUSES, STOP_SIGNALS } from '../../enums/step-failure-cause.ts'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'

const tokenCount = z.number().int().min(0).max(2147483647).nullable()
const usageSchema = z.strictObject({
  inputTokens: tokenCount,
  outputTokens: tokenCount,
  cacheReadInputTokens: tokenCount,
  cacheWriteInputTokens: tokenCount,
})

const stopSignalSchema = z.enum(STOP_SIGNALS)

export const stepFailureCauseSchema = z.enum(STEP_FAILURE_CAUSES)
export type StepFailureCause = z.infer<typeof stepFailureCauseSchema>

export const stepReportRequestSchema = z.strictObject({
  summary: z.string().nullish(),
  assessment: assessmentSchema.optional(),
  branch: z.string().max(255).nullish(),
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
