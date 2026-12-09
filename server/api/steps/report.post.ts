import { createError, defineEventHandler } from 'h3'
import { stepReportRequestSchema } from '#shared/utils/zod-schemas/step-report.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { readArtifactBody } from '#server/utils/artifact/http.utils.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireStepContext } from '#server/utils/guards/require-step-context.ts'
import { recordStepReport } from '#server/utils/run/repository.utils.ts'

// Only the authenticated pod's own step can accept a report.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  await requireStepContext(event)
  const report = await readArtifactBody(event, stepReportRequestSchema)
  const {
    runId, stepId, model = null, agentImage = null, agentImageId = null,
  } = event.context.step!
  const saved = await recordStepReport(useDB(), runId, stepId, {
    model,
    agentImage,
    agentImageId,
  }, report)
  if (!saved) {
    throw createError({
      statusCode: 409,
      message: 'Step already reported',
    })
  }
  return {
    stepId,
    model,
    costUsd: saved.costUsd === null ? null : Number(saved.costUsd),
    cause: saved.cause,
  }
})
