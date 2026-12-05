import { defineEventHandler, setResponseHeader } from 'h3'
import { useDB } from '#server/db/use-db.ts'
import { requireUser } from '#server/utils/guards/require-user.ts'
import { listRuns } from '#server/utils/run/read-repository.utils.ts'

// List run summaries for the signed-in viewer.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return listRuns(useDB())
})
