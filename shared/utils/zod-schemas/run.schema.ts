import { STEP_ROLES } from '../../enums/step-role.ts'
import { RUN_STATUSES } from '../../enums/run-status.ts'
import { z } from 'zod'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'

export const stepRoleSchema = z.enum(STEP_ROLES)
export type StepRole = z.infer<typeof stepRoleSchema>

export const workflowsVersionSchema = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._+-]{0,99}$/).nullable()
export const stepTurnCapsSchema = z.record(z.string().min(1), z.int().positive()).nullable()

export const taskContextSchema = z.strictObject({
  title: z.string().max(256),
  tldr: z.string().max(500).nullable(),
  tldrModel: z.string().max(100).nullable(),
  tldrSourceHash: z.string().regex(/^[0-9a-fA-F]{64}$/).nullable(),
})

export const assessmentSchema = z.strictObject({
  version: z.literal(1),
  kind: z.enum([
    'docs',
    'fix',
    'feature',
    'refactor',
    'other',
  ]),
  size: z.enum([
    'trivial',
    'small',
    'medium',
    'large',
    'too-large',
  ]),
  specification: z.enum([
    'open',
    'partial',
    'detailed',
  ]),
  rationale: z.string().max(1000),
})

export const createRunRequestSchema = z.strictObject({
  workflowType: z.string().regex(/^[a-z0-9][a-z0-9.-]*$/),
  repository: z.string().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/),
  issue: taskContextSchema.optional(),
  issueNumber: z.int().positive().max(2147483647),
  stepModels: z.record(z.string().min(1), z.string().min(1)),
  workflowsVersion: workflowsVersionSchema.optional(),
  stepTurnCaps: stepTurnCapsSchema.optional(),
})
export type CreateRunRequest = z.infer<typeof createRunRequestSchema>

export const createRunResponseSchema = z.strictObject({
  runId: uuidSchema,
})
export type CreateRunResponse = z.infer<typeof createRunResponseSchema>

const runStatusSchema = z.enum(RUN_STATUSES)
export type RunStatus = z.infer<typeof runStatusSchema>

const failureText = z.string().max(2000)
const runFailureSchema = z.strictObject({
  displayName: failureText,
  templateName: failureText,
  phase: failureText,
  message: failureText,
  podName: failureText,
  finishedAt: utcInstantSchema.nullable(),
})

export const runReportRequestSchema = z.strictObject({
  status: runStatusSchema,
  durationSeconds: z.number().nonnegative().max(999999999.9),
  prUrl: z.string().regex(/^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/pull\/[1-9][0-9]*$/).nullable(),
  failures: z.array(runFailureSchema).max(50),
  pullRequest: taskContextSchema.nullish(),
}).refine(value => value.pullRequest == null || value.prUrl !== null, {
  path: ['pullRequest'],
  message: 'Requires a non-null prUrl',
})
export type RunReportRequest = z.infer<typeof runReportRequestSchema>
