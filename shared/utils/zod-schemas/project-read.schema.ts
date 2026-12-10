import { z } from 'zod'
import { uuidSchema } from './common.schema.ts'
import { repositorySlugSchema } from './repository-read.schema.ts'
import { createRunRequestSchema } from './run.schema.ts'

// URL path segment for a project. 'all' stays rejected to match the database check.
export const projectSlugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).refine(slug => slug !== 'all')

export const projectParametersSchema = z.strictObject({ projectId: uuidSchema })

export const projectRepositorySchema = z.strictObject({
  id: uuidSchema,
  fullName: createRunRequestSchema.shape.repository,
  slug: repositorySlugSchema,
  description: z.string().nullable(),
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
