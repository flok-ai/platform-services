import { createError, defineEventHandler, getValidatedRouterParams, setResponseHeader } from 'h3'
import { z } from 'zod'
import { viewerRunParametersSchema } from '#shared/utils/zod-schemas/viewer-run.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { requireViewerUser } from '#server/utils/guards/require-viewer-user.ts'
import { findViewerRun } from '#server/utils/run/viewer-repository.utils.ts'

// Read a run and its steps for the signed-in viewer.
export default defineEventHandler(async (event) => {
  await requireViewerUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = await getValidatedRouterParams(event, params => viewerRunParametersSchema.safeParse(params))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const run = await findViewerRun(useDB(), result.data.runId)
  if (!run) {
    throw createError({
      statusCode: 404,
      message: 'Run not found',
    })
  }
  return run
})
