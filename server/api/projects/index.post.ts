import { createError, defineEventHandler, readValidatedBody, setResponseHeader, setResponseStatus } from 'h3'
import { z } from 'zod'
import { createProjectRequestSchema } from '#shared/utils/zod-schemas/project-write.schema.ts'
import type { Project } from '#shared/utils/zod-schemas/project-read.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'
import { createProject } from '#server/utils/project/create-project.utils.ts'

// Create a project for the signed-in user. The server generates the slug.
// NOTE: any signed-in user can create projects because there is no authorization beyond
// authentication yet. Revisit when authorization exists.
export default defineEventHandler(async (event): Promise<Project> => {
  await requireAuthentication(event)
  requireUser(event)
  const result = await readValidatedBody(event, input => createProjectRequestSchema.safeParse(input))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const created = await createProject(useDB(), result.data)
  if ('conflict' in created) {
    throw createError({
      statusCode: 409,
      message: 'A project with this name already exists',
    })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, 201)
  return created.project
})
