import { afterAll, beforeAll, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { runs } from '../../server/db/schema.ts'
import { createRun, findOrCreateStep } from '../../server/utils/run/repository.utils.ts'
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

const metadata = {
  workflowType: 'initial-release',
  repository: 'flok-ai/platform-services',
  issueNumber: 69,
  stepModels: {
    planner: 'example-model',
    coder: 'example-model',
  },
}

test('registers a workflow once with the original metadata', async () => {
  const workflowUid = randomUUID()
  const db = connection.db
  const ids = await Promise.all([createRun(db, workflowUid, metadata), createRun(db, workflowUid, metadata)])
  expect(ids[1]).toBe(ids[0])
  expect(await createRun(db, workflowUid, {
    ...metadata,
    issueNumber: 1,
  })).toBe(ids[0])
  const rows = await db.select().from(runs).where(eq(runs.workflowUid, workflowUid))
  expect(rows).toEqual([
    {
      ...metadata,
      id: ids[0],
      workflowUid,
      createdAt: expect.any(Date),
    },
  ])
})

test('a second pod of the same role gets a distinct record and the same plan binding', async () => {
  const db = connection.db
  const workflowUid = randomUUID()
  expect(await findOrCreateStep(db, workflowUid, 'unregistered', 'coder')).toBeUndefined()
  const runId = await createRun(db, workflowUid, metadata)
  const planner = await findOrCreateStep(db, workflowUid, 'planner-node', 'planner')
  expect(planner?.step.runId).toBe(runId)
  const [coder, repeated] = await Promise.all([findOrCreateStep(db, workflowUid, 'coder-node', 'coder'), findOrCreateStep(db, workflowUid, 'coder-node', 'coder')])
  expect(coder?.step.id).toBeDefined()
  expect(repeated).toEqual(coder)
  const secondCoder = await findOrCreateStep(db, workflowUid, 'other-coder-node', 'coder')
  expect(secondCoder?.step.id).toBeDefined()
  expect(secondCoder?.step.id).not.toBe(coder?.step.id)
  expect(secondCoder?.planner?.id).toBe(planner?.step.id)
  expect(await findOrCreateStep(db, workflowUid, 'planner-node', 'coder')).toBeUndefined()
  expect(await findOrCreateStep(db, workflowUid, 'other-planner-node', 'planner')).toBeUndefined()
})
