import { afterAll, beforeAll, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { projects, repositories, runs } from '../../server/db/schema.ts'
import { listProjectRuns } from '../../server/utils/project/list-project-runs.utils.ts'
import { listProjects } from '../../server/utils/project/list-projects.utils.ts'
import { projectListSchema } from '../../shared/utils/zod-schemas/project-read.schema.ts'
import { createTestDatabase } from './support/database.ts'

let database: Awaited<ReturnType<typeof createTestDatabase>>
let connection: ReturnType<typeof database.connect>
beforeAll(async () => {
  database = await createTestDatabase()
  connection = database.connect()
})
afterAll(async () => {
  await connection?.pool.end()
  await database?.drop()
})

test('groups repositories by project, ordered by name, and keeps empty projects', async () => {
  const { db } = connection
  const [
    beta,
    alpha,
    empty,
  ] = await db.insert(projects).values([
    {
      name: 'Beta',
      slug: 'beta',
    },
    {
      name: 'Alpha',
      slug: 'alpha',
      description: 'First',
    },
    {
      name: 'Empty',
      slug: 'empty',
    },
  ]).returning()
  await db.insert(repositories).values([
    {
      projectId: alpha!.id,
      githubRepoId: 1n,
      fullName: 'org/zeta',
      slug: 'org-zeta',
    },
    {
      projectId: alpha!.id,
      githubRepoId: 2n,
      fullName: 'org/Alpha',
      slug: 'org-alpha',
      description: 'Lead repo',
    },
    {
      projectId: beta!.id,
      githubRepoId: 3n,
      fullName: 'org/gamma',
      slug: 'org-gamma',
    },
  ])

  // The migrated test database is seeded with other projects; assert only on this test's rows.
  const created = new Set([
    alpha!.id,
    beta!.id,
    empty!.id,
  ])
  const everything = await listProjects(db)
  const result = everything.filter(project => created.has(project.id))
  expect(projectListSchema.parse(everything)).toEqual(everything)
  expect(result.map(project => project.name)).toEqual([
    'Alpha',
    'Beta',
    'Empty',
  ])
  expect(result[0]).toMatchObject({ description: 'First' })
  expect(result[0]!.repositories.map(repository => repository.fullName)).toEqual(['org/Alpha', 'org/zeta'])
  expect(result[0]!.repositories[0]).toMatchObject({ description: 'Lead repo' })
  expect(result[1]!.repositories.map(repository => repository.fullName)).toEqual(['org/gamma'])
  expect(result.find(project => project.id === empty!.id)!.repositories).toEqual([])
})

test('lists only the runs of repositories in the project, newest first, and distinguishes a missing project', async () => {
  const { db } = connection
  const [
    mine,
    other,
    bare,
  ] = await db.insert(projects).values([
    {
      name: 'Runs mine',
      slug: 'runs-mine',
    },
    {
      name: 'Runs other',
      slug: 'runs-other',
    },
    {
      name: 'Runs bare',
      slug: 'runs-bare',
    },
  ]).returning()
  const [mineRepo, otherRepo] = await db.insert(repositories).values([
    {
      projectId: mine!.id,
      githubRepoId: 11n,
      fullName: 'org/runs-mine',
      slug: 'org-runs-mine',
    },
    {
      projectId: other!.id,
      githubRepoId: 12n,
      fullName: 'org/runs-other',
      slug: 'org-runs-other',
    },
  ]).returning()
  const [
    olderId,
    newerId,
    otherId,
  ] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ]
  await db.insert(runs).values([
    {
      id: olderId,
      repositoryId: mineRepo!.id,
      createdAt: new Date('2026-12-01T00:00:00Z'),
    },
    {
      id: newerId,
      repositoryId: mineRepo!.id,
      createdAt: new Date('2026-12-02T00:00:00Z'),
    },
    {
      id: otherId,
      repositoryId: otherRepo!.id,
    },
  ])

  const result = await listProjectRuns(db, mine!.id)
  expect(result?.map(run => run.id)).toEqual([newerId, olderId])
  expect(result?.every(run => run.projectId === mine!.id && run.projectName === 'Runs mine')).toBe(true)
  expect(await listProjectRuns(db, bare!.id)).toEqual([])
  expect(await listProjectRuns(db, randomUUID())).toBeUndefined()
})

test('backfills slugs for the seeded projects', async () => {
  const seeded = await listProjects(connection.db)
  expect(seeded.filter(project => ['Flok', 'AKS Architect'].includes(project.name)).map(project => project.slug).sort()).toEqual(['aks-architect', 'flok'])
})

test('rejects slugs that are reserved, malformed or already used', async () => {
  const { db } = connection
  const insert = (name: string, slug: string) => db.insert(projects).values({
    name,
    slug,
  })
  await expect(insert('Slug all', 'all')).rejects.toThrow()
  for (const slug of [
    'Upper',
    'two--hyphens',
    '-leading',
    'trailing-',
    'has space',
    '',
  ]) {
    await expect(insert('Slug bad ' + slug, slug)).rejects.toThrow()
  }
  await insert('Slug first', 'slug-taken')
  await expect(insert('Slug second', 'slug-taken')).rejects.toThrow()
})

test('backfills slugs for the seeded repositories', async () => {
  const seeded = await connection.db.select({ slug: repositories.slug }).from(repositories)
  const slugs = seeded.map(repository => repository.slug)
  expect(slugs).toEqual(expect.arrayContaining([
    'flok-ai-infrastructure',
    'julie-ng-flok-eval-target',
    'julie-ng-aks-architect-ai',
  ]))
})

test('rejects repository slugs that are reserved, malformed or already used', async () => {
  const { db } = connection
  const [project] = await db.insert(projects).values({
    name: 'Repository slug checks',
    slug: 'repository-slug-checks',
  }).returning()
  let githubRepoId = 100n
  const insert = (slug: string) => db.insert(repositories).values({
    projectId: project!.id,
    githubRepoId: githubRepoId++,
    fullName: 'org/slug-' + githubRepoId,
    slug,
  })
  await expect(insert('all')).rejects.toThrow()
  for (const slug of [
    'Upper',
    'two--hyphens',
    '-leading',
    'trailing-',
    'has.dot',
    'has_underscore',
    '',
  ]) {
    await expect(insert(slug)).rejects.toThrow()
  }
  await insert('repo-slug-taken')
  await expect(insert('repo-slug-taken')).rejects.toThrow()
})
