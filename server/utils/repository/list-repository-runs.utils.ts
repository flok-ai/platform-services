/**
 * Read projection for the runs of one repository.
 * @module
 */
import { eq } from 'drizzle-orm'
import type { RunSummary } from '../../../shared/utils/zod-schemas/run-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { repositories } from '../../db/schema.ts'
import { listRuns } from '../run/read-repository.utils.ts'

/**
 * List the runs of one repository, newest first.
 * @param db - Application client or isolated test database.
 * @param repositoryId - Validated repository ID.
 * @returns Run summaries, empty for a repository without runs, or undefined if the repository does not exist.
 */
export async function listRepositoryRuns(db: Database, repositoryId: string): Promise<RunSummary[] | undefined> {
  const [repository] = await db.select({ id: repositories.id }).from(repositories).where(eq(repositories.id, repositoryId))
  return repository ? listRuns(db, { repositoryId }) : undefined
}
