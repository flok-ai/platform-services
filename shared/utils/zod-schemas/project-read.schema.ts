import { z } from 'zod'
import { uuidSchema } from './common.schema.ts'
import { createRunRequestSchema } from './run.schema.ts'

export const projectParametersSchema = z.strictObject({ projectId: uuidSchema })

export const projectRepositorySchema = z.strictObject({
  id: uuidSchema,
  fullName: createRunRequestSchema.shape.repository,
  description: z.string().nullable(),
})

export const projectSchema = z.strictObject({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  repositories: z.array(projectRepositorySchema),
})

export const projectListSchema = z.array(projectSchema)

export type Project = z.infer<typeof projectSchema>
