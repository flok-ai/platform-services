import { ARTIFACT_STATES } from '#shared/enums/artifact-state.ts'
import { createError, defineEventHandler } from 'h3'
import { requireArtifactAccess } from '#server/utils/guards/require-artifact-access.ts'
import { requireArtifactConfiguration } from '#server/utils/guards/require-artifact-configuration.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requireStepContext } from '#server/utils/guards/require-step-context.ts'
import { signDownload } from '#server/utils/artifact/azure-sas.utils.ts'
import { preventCaching, readArtifactId } from '#server/utils/artifact/http.utils.ts'
import { useArtifactStorage } from '#server/utils/artifact/use-artifact-storage.ts'

// Issue a just-in-time download SAS; 409 until an upload has been reported.
export default defineEventHandler(async (event) => {
  await requireAuthentication(event)
  await requireStepContext(event)
  const id = await readArtifactId(event)
  preventCaching(event)
  requireArtifactConfiguration(event)
  await requireArtifactAccess(event, id, () => 'read')
  const record = event.context.artifact!
  if (record.state !== ARTIFACT_STATES.UPLOADED) {
    throw createError({
      statusCode: 409,
      message: 'No successful upload has been reported',
    })
  }
  return signDownload(useArtifactStorage(event), record)
})
