import { ARTIFACT_STATES } from '#shared/enums/artifact-state.ts'
import { createError, defineEventHandler, getValidatedRouterParams, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { z } from 'zod'
import { stepParametersSchema } from '#shared/utils/zod-schemas/run-read.schema.ts'
import { useDB } from '#server/db/use-db.ts'
import { listArtifactsByReferences } from '#server/utils/artifact/repository.utils.ts'
import { readTranscript } from '#server/utils/artifact/read-transcript.utils.ts'
import { useArtifactStorage } from '#server/utils/artifact/use-artifact-storage.ts'
import { requireArtifactConfiguration } from '#server/utils/guards/require-artifact-configuration.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'

// Read a step's uploaded transcript through the server.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  requireUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = await getValidatedRouterParams(event, params => stepParametersSchema.safeParse(params))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  requireArtifactConfiguration(event)
  const { runId, stepId } = result.data
  const [artifact] = await listArtifactsByReferences(useDB(), [
    {
      runId,
      producerStepId: stepId,
      name: 'transcript',
    },
  ])
  if (artifact?.state === ARTIFACT_STATES.UPLOADED) {
    const { artifactMaxBytesTranscript } = useRuntimeConfig(event)
    const { service, container } = useArtifactStorage(event)
    const transcript = await readTranscript(service.getContainerClient(container), artifact.reference, artifactMaxBytesTranscript)
    if (transcript !== undefined) {
      return transcript
    }
  }
  throw createError({
    statusCode: 404,
    message: 'Transcript not found',
  })
})
