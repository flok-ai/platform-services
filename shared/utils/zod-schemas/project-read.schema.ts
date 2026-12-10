import { z } from 'zod'
import { utcInstantSchema, uuidSchema } from './common.schema.ts'
import { repositorySlugSchema } from './repository-read.schema.ts'
import { createRunRequestSchema, runReportRequestSchema } from './run.schema.ts'

// URL path segment for a project. 'all' stays rejected to match the database check.
export const projectSlugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).refine(slug => slug !== 'all')

export const projectParametersSchema = z.strictObject({ projectId: uuidSchema })

// Newest run of a repository, enough for a one-line summary and a link; null status means no outcome reported yet.
export const repositoryLastRunSchema = z.strictObject({
  id: uuidSchema,
  status: runReportRequestSchema.shape.status.nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  costUsd: z.number().nonnegative(),
  createdAt: utcInstantSchema,
})

export const projectRepositorySchema = z.strictObject({
  id: uuidSchema,
  fullName: createRunRequestSchema.shape.repository,
  slug: repositorySlugSchema,
  description: z.string().nullable(),
  runCount: z.int().nonnegative(),
  lastRun: repositoryLastRunSchema.nullable(),
})

export const projectSchema = z.strictObject({
  id: uuidSchema,
  name: z.string(),
  slug: projectSlugSchema,
  description: z.string().nullable(),
  repositories: z.array(projectRepositorySchema),
})

export const projectListSchema = z.array(projectSchema)

export type Project = z.infer<typeof projectSchema>
