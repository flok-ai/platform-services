import { createError, defineEventHandler, getValidatedRouterParams, setResponseHeader } from 'h3'
import { z } from 'zod'
import { runParametersSchema } from '#shared/utils/zod-schemas/run-read.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'
import { findRun } from '#server/utils/run/read-repository.utils.ts'

// Read a run and its steps for the signed-in user.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  requireUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = await getValidatedRouterParams(event, params => runParametersSchema.safeParse(params))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const run = await findRun(useDB(), result.data.runId)
  if (!run) {
    throw createError({
      statusCode: 404,
      message: 'Run not found',
    })
  }
  return run
})
