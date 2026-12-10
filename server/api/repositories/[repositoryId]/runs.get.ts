import { createError, defineEventHandler, getValidatedRouterParams, setResponseHeader } from 'h3'
import { z } from 'zod'
import { repositoryParametersSchema } from '#shared/utils/zod-schemas/repository-read.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'
import { listRepositoryRuns } from '#server/utils/repository/list-repository-runs.utils.ts'

// List run summaries for one repository for the signed-in user.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  requireUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = await getValidatedRouterParams(event, params => repositoryParametersSchema.safeParse(params))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const runs = await listRepositoryRuns(useDB(), result.data.repositoryId)
  if (!runs) {
    throw createError({
      statusCode: 404,
      message: 'Repository not found',
    })
  }
  return runs
})
