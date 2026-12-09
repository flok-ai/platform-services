import { createError, defineEventHandler, getValidatedRouterParams, setResponseHeader } from 'h3'
import { z } from 'zod'
import { projectParametersSchema } from '#shared/utils/zod-schemas/project-read.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'
import { listProjectRuns } from '#server/utils/project/list-project-runs.utils.ts'

// List run summaries for one project for the signed-in user.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  requireUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = await getValidatedRouterParams(event, params => projectParametersSchema.safeParse(params))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const runs = await listProjectRuns(useDB(), result.data.projectId)
  if (!runs) {
    throw createError({
      statusCode: 404,
      message: 'Project not found',
    })
  }
  return runs
})
