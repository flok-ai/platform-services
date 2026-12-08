import { createError, defineEventHandler, readValidatedBody, setResponseHeader, setResponseStatus } from 'h3'
import { z } from 'zod'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { requirePodPrincipal } from '#server/utils/guards/require-pod-principal.ts'
import { createRun } from '#server/utils/run/repository.utils.ts'
import { useDB } from '#server/db/use-db.ts'
import { logSecurityEvent } from '#server/utils/log-security-event.utils.ts'
import { createRunRequestSchema } from '#shared/utils/zod-schemas/run.schema.ts'
import type { CreateRunResponse } from '#shared/utils/zod-schemas/run.schema.ts'

// Register the verified Workflow once and return only its stored run ID.
export default defineEventHandler(async (event): Promise<CreateRunResponse> => {
  await requireAuthentication(event)
  requirePodPrincipal(event)
  const caller = event.context.principal.pod
  if (caller.role !== 'foreman') {
    logSecurityEvent(event, 'foreman_required')
    throw createError({
      statusCode: 403,
      message: 'Forbidden',
    })
  }
  const result = await readValidatedBody(event, input => createRunRequestSchema.safeParse(input))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }
  const runId = await createRun(useDB(), caller.workflowUid, result.data)
  if (!runId) {
    throw createError({
      statusCode: 400,
      message: 'Repository is not registered',
    })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, 201)
  return { runId }
})
