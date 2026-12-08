import { createError, defineEventHandler, readValidatedBody, setResponseHeader } from 'h3'
import { z } from 'zod'
import { useDB } from '#server/db/use-db.ts'
import { requireAuthentication } from '#server/utils/guards/require-authentication.ts'
import { logSecurityEvent } from '#server/utils/log-security-event.utils.ts'
import { findRunForReport, recordRunReport } from '#server/utils/run/repository.utils.ts'
import { runReportRequestSchema } from '#shared/utils/zod-schemas/run.schema.ts'
import type { CreateRunResponse } from '#shared/utils/zod-schemas/run.schema.ts'

// Record the verified Workflow's final result once.
export default defineEventHandler(async (event): Promise<CreateRunResponse> => {
  await requireAuthentication(event)
  const { principal } = event.context
  if (principal?.kind !== 'pod') {
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
  const caller = principal.pod
  if (caller.role !== 'run-reporter') {
    logSecurityEvent(event, 'run_reporter_required')
    throw createError({
      statusCode: 403,
      message: 'Forbidden',
    })
  }

  const result = await readValidatedBody(event, input => runReportRequestSchema.safeParse(input))
  if (!result.success) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: z.flattenError(result.error),
    })
  }

  const db = useDB()
  const run = await findRunForReport(db, caller.workflowUid)
  if (!run) {
    logSecurityEvent(event, 'run_not_found')
    throw createError({
      statusCode: 403,
      message: 'Forbidden',
    })
  }

  const report = result.data
  const prRepository = report.prUrl?.split('/').slice(3, 5).join('/')
  if (prRepository && prRepository.toLowerCase() !== run.repository?.toLowerCase()) {
    throw createError({
      statusCode: 400,
      message: 'Invalid request',
      data: {
        formErrors: [],
        fieldErrors: { prUrl: ['Must reference the registered repository'] },
      },
    })
  }

  const saved = await recordRunReport(db, run.id, report)
  if (!saved) {
    throw createError({
      statusCode: 409,
      message: 'Run already reported',
    })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return saved
})
