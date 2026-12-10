/**
 * Read projection for the project list.
 * @module
 */
import { asc, eq, sql } from 'drizzle-orm'
import type { Project } from '../../../shared/utils/zod-schemas/project-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { projects, repositories } from '../../db/schema.ts'

/**
 * List every project with its current repositories.
 * @param db - Application client or isolated test database.
 * @returns Projects by name, each with repositories by full name ignoring case. A project without repositories is included with an empty list.
 */
export async function listProjects(db: Database): Promise<Project[]> {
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
      entry.repositories.push(repository)
    }
  }
  return [...byId.values()]
}
