/**
 * Read projection for the runs of one project.
 * @module
 */
import { eq } from 'drizzle-orm'
import type { RunSummary } from '../../../shared/utils/zod-schemas/run-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { projects } from '../../db/schema.ts'
import { listRuns } from '../run/read-repository.utils.ts'

/**
 * List the runs of one project, newest first.
 * @param db - Application client or isolated test database.
 * @param projectId - Validated project ID.
 * @returns Run summaries, empty for a project without runs, or undefined if the project does not exist.
 */
export async function listProjectRuns(db: Database, projectId: string): Promise<RunSummary[] | undefined> {
  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId))
  return project ? listRuns(db, { projectId }) : undefined
}
