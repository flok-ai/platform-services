import { defineEventHandler, setResponseHeader } from 'h3'
import { useDB } from '#server/db/use-db.ts'
import { requireViewerUser } from '#server/utils/guards/require-viewer-user.ts'
import { listViewerRuns } from '#server/utils/run/viewer-repository.utils.ts'

// List run summaries for the signed-in viewer.
export default defineEventHandler(async (event) => {
  await requireViewerUser(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return listViewerRuns(useDB())
})
