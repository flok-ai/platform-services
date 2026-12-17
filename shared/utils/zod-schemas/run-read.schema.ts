import { RUN_STATUSES } from '../../enums/run-status.ts'
import { TASK_SIZES } from '../../enums/task-size.ts'
import { z } from 'zod'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'
import { projectSlugSchema } from './project-read.schema.ts'
import { repositorySlugSchema } from './repository-read.schema.ts'
import { assessmentSchema, createRunRequestSchema, runReportRequestSchema, stepRoleSchema, stepTurnCapsSchema, workflowsVersionSchema } from './run.schema.ts'
import { stepFailureCauseSchema } from './step-report.schema.ts'

export const runParametersSchema = z.strictObject({ runId: uuidSchema })

export const stepParametersSchema = runParametersSchema.extend({ stepId: uuidSchema })

// Goose owns the export schema, so preserve all fields and require only a JSON object.
export const transcriptSchema = z.looseObject({})

// Role and outcome only: enough to show where a run is or failed. Details are on the run itself.
const stepSummarySchema = z.strictObject({
  role: stepRoleSchema,
  status: z.enum([RUN_STATUSES.SUCCEEDED, RUN_STATUSES.FAILED]).nullable(),
})

const issueSchema = z.strictObject({
  number: createRunRequestSchema.shape.issueNumber,
  title: z.string().nullable(),
  tldr: z.string().nullable(),
})
const pullRequestSummarySchema = issueSchema.omit({ tldr: true })

export const runSummarySchema = z.strictObject({
  id: uuidSchema,
  repository: createRunRequestSchema.shape.repository,
  repositoryId: uuidSchema,
  repositorySlug: repositorySlugSchema,
  projectId: uuidSchema,
  projectSlug: projectSlugSchema,
  projectName: z.string(),
  issue: issueSchema.nullable(),
  pullRequest: pullRequestSummarySchema.nullable(),
  issueNumber: createRunRequestSchema.shape.issueNumber.nullable(),
  prUrl: runReportRequestSchema.shape.prUrl,
  status: runReportRequestSchema.shape.status.nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  costUsd: z.number().nonnegative(),
  createdAt: utcInstantSchema,
  steps: z.array(stepSummarySchema),
})

const tokenCount = z.int().nonnegative().nullable()
const runStepSchema = z.strictObject({
  id: uuidSchema,
  role: stepRoleSchema,
  model: z.string().nullable(),
  agentImage: z.string().nullable(),
  agentImageId: z.string().nullable(),
  startedAt: utcInstantSchema.nullable(),
  status: z.enum([RUN_STATUSES.SUCCEEDED, RUN_STATUSES.FAILED]).nullable(),
  exitCode: z.int().min(0).max(255).nullable(),
  cause: stepFailureCauseSchema.nullable(),
  summary: z.string().nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  inputTokens: tokenCount,
  outputTokens: tokenCount,
  cacheReadInputTokens: tokenCount,
  cacheWriteInputTokens: tokenCount,
  costUsd: z.number().nonnegative().nullable(),
})

export const runListSchema = z.array(runSummarySchema)
export const runDetailSchema = runSummarySchema.extend({
  pullRequest: pullRequestSummarySchema.extend({
    url: z.string().url(),
    tldr: z.string().nullable(),
    state: z.string().nullable(),
    mergedAt: utcInstantSchema.nullable(),
    closedAt: utcInstantSchema.nullable(),
  }).nullable(),
  branch: z.string().nullable(),
  assessment: assessmentSchema.extend({ size: z.enum(TASK_SIZES) }).nullable(),
  workflowsVersion: workflowsVersionSchema,
  stepTurnCaps: stepTurnCapsSchema,
  steps: z.array(runStepSchema),
})

export type RunSummary = z.infer<typeof runSummarySchema>
export type RunDetail = z.infer<typeof runDetailSchema>
