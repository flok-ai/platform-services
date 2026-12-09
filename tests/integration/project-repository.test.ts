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
    { name: 'Beta' },
    {
      name: 'Alpha',
      description: 'First',
    },
    { name: 'Empty' },
  ]).returning()
  await db.insert(repositories).values([
    {
      projectId: alpha!.id,
      githubRepoId: 1n,
      fullName: 'org/zeta',
    },
    {
      projectId: alpha!.id,
      githubRepoId: 2n,
      fullName: 'org/Alpha',
      description: 'Lead repo',
    },
    {
      projectId: beta!.id,
      githubRepoId: 3n,
      fullName: 'org/gamma',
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
    { name: 'Runs mine' },
    { name: 'Runs other' },
    { name: 'Runs bare' },
  ]).returning()
  const [mineRepo, otherRepo] = await db.insert(repositories).values([
    {
      projectId: mine!.id,
      githubRepoId: 11n,
      fullName: 'org/runs-mine',
    },
    {
      projectId: other!.id,
      githubRepoId: 12n,
      fullName: 'org/runs-other',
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
