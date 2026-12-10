/**
 * Read projection for the project list.
 * @module
 */
import { asc, count, desc, eq, sql } from 'drizzle-orm'
import type { Project } from '../../../shared/utils/zod-schemas/project-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { projects, repositories, runs } from '../../db/schema.ts'

/**
 * List every project with its current repositories, each with its run count and newest run.
 * @param db - Application client or isolated test database.
 * @returns Projects by name, each with repositories by full name ignoring case. A repository without runs has `runCount` 0 and a null `lastRun`. A project without repositories is included with an empty list.
 */
export async function listProjects(db: Database): Promise<Project[]> {
  // Two grouped reads over runs, not a join per repository: totals, then the newest run of each.
  const counts = await db.select({
    repositoryId: runs.repositoryId,
    runCount: count(),
  }).from(runs).groupBy(runs.repositoryId)
  const latest = await db.selectDistinctOn([runs.repositoryId], {
    repositoryId: runs.repositoryId,
    id: runs.id,
    status: runs.status,
    durationSeconds: runs.durationSeconds,
    costUsd: runs.costUsd,
    createdAt: runs.createdAt,
  }).from(runs).orderBy(runs.repositoryId, desc(runs.createdAt), desc(runs.id))
  const countByRepository = new Map(counts.map(row => [row.repositoryId, row.runCount]))
  const lastRunByRepository = new Map(latest.map(({
    repositoryId, createdAt, ...run
  }) => [
    repositoryId,
    {
      ...run,
      durationSeconds: run.durationSeconds === null ? null : Number(run.durationSeconds),
      costUsd: Number(run.costUsd),
      createdAt: createdAt.toISOString(),
    },
  ]))

  const rows = await db.select({
    project: {
      id: projects.id,
      name: projects.name,
      slug: projects.slug,
      description: projects.description,
    },
    repository: {
      id: repositories.id,
      fullName: repositories.fullName,
      slug: repositories.slug,
      description: repositories.description,
    },
  }).from(projects)
    .leftJoin(repositories, eq(repositories.projectId, projects.id))
    .orderBy(asc(projects.name), asc(projects.id), asc(sql`lower(${repositories.fullName})`), asc(repositories.id))

  const byId = new Map<string, Project>()
  for (const { project, repository } of rows) {
    const entry = byId.get(project.id) ?? {
      ...project,
      repositories: [],
    }
    byId.set(project.id, entry)
    if (repository) {
      entry.repositories.push({
        ...repository,
        runCount: countByRepository.get(repository.id) ?? 0,
        lastRun: lastRunByRepository.get(repository.id) ?? null,
      })
    }
  }
  return [...byId.values()]
}
