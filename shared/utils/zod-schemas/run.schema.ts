import { z } from 'zod'
import { uuidSchema } from './common.schema.ts'

export const stepRoleSchema = z.enum([
  'planner',
  'coder',
  'reviewer',
])
export type StepRole = z.infer<typeof stepRoleSchema>

export const createRunRequestSchema = z.strictObject({
  workflowType: z.string().regex(/^[a-z0-9][a-z0-9.-]*$/),
  repository: z.string().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/),
  issueNumber: z.int().positive().max(2147483647),
  stepModels: z.record(z.string().min(1), z.string().min(1)),
})
export type CreateRunRequest = z.infer<typeof createRunRequestSchema>

export const createRunResponseSchema = z.strictObject({
  runId: uuidSchema,
})
export type CreateRunResponse = z.infer<typeof createRunResponseSchema>
