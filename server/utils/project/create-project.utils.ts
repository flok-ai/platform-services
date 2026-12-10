/**
 * Creation of projects with generated slugs.
 * @module
 */
import type { CreateProjectRequest } from '../../../shared/utils/zod-schemas/project-write.schema.ts'
import type { Project } from '../../../shared/utils/zod-schemas/project-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { projects } from '../../db/schema.ts'
import { uniqueViolationConstraint } from '../unique-violation-constraint.utils.ts'
import { generateProjectSlug } from './generate-project-slug.utils.ts'

const MAX_SLUG_ATTEMPTS = 5

/**
 * Create a project with a generated slug. A slug that collides with another project is regenerated.
 * @param db - Application client or isolated test database.
 * @param input - Validated name and optional description.
 * @param generateSlug - Slug generator, replaced only by tests that force collisions.
 * @returns The new project with no repositories, or `{ conflict: 'name' }` if the name is taken.
 * @throws Error if every slug attempt collided, which only happens with a broken generator.
 */
export async function createProject(
  db: Database,
  input: CreateProjectRequest,
  generateSlug: (name: string) => string = generateProjectSlug,
): Promise<{ project: Project } | { conflict: 'name' }> {
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    try {
      const [created] = await db.insert(projects).values({
        name: input.name,
        slug: generateSlug(input.name),
        description: input.description ?? null,
      }).returning({
        id: projects.id,
        name: projects.name,
        slug: projects.slug,
        description: projects.description,
      })
      return {
        project: {
          ...created!,
          repositories: [],
        },
      }
    } catch (error) {
      const constraint = uniqueViolationConstraint(error)
      if (constraint === 'projects_name_unique') {
        return { conflict: 'name' }
      }
      if (constraint !== 'projects_slug_unique') {
        throw error
      }
    }
  }
  throw new Error('Could not generate a unique project slug')
}
