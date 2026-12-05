import { z } from 'zod'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'
import { createRunRequestSchema, runReportRequestSchema, stepRoleSchema } from './run.schema.ts'
import { stepFailureCauseSchema } from './step-report.schema.ts'

export const viewerRunParametersSchema = z.strictObject({ runId: uuidSchema })

export const viewerRunSummarySchema = z.strictObject({
  id: uuidSchema,
  repository: createRunRequestSchema.shape.repository.nullable(),
  issueNumber: createRunRequestSchema.shape.issueNumber.nullable(),
  prUrl: runReportRequestSchema.shape.prUrl,
  status: runReportRequestSchema.shape.status.nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  costUsd: z.number().nonnegative(),
  createdAt: utcInstantSchema,
})

const tokenCount = z.int().nonnegative().nullable()
const viewerStepSchema = z.strictObject({
  id: uuidSchema,
  role: stepRoleSchema,
  model: z.string().nullable(),
  status: z.enum(['Succeeded', 'Failed']).nullable(),
  exitCode: z.int().min(0).max(255).nullable(),
  cause: stepFailureCauseSchema.nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  inputTokens: tokenCount,
  outputTokens: tokenCount,
  cacheReadInputTokens: tokenCount,
  cacheWriteInputTokens: tokenCount,
  costUsd: z.number().nonnegative().nullable(),
})

export const viewerRunListSchema = z.array(viewerRunSummarySchema)
export const viewerRunDetailSchema = viewerRunSummarySchema.extend({ steps: z.array(viewerStepSchema) })

export type ViewerRunSummary = z.infer<typeof viewerRunSummarySchema>
export type ViewerRunDetail = z.infer<typeof viewerRunDetailSchema>
