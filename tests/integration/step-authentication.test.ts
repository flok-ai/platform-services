import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import type { Database } from '../../server/db/connection.ts'
import { createRun } from '../../server/utils/run/repository.utils.ts'
import { requireAuthentication } from '../../server/utils/guards/require-authentication.ts'
import { requireStepContext } from '../../server/utils/guards/require-step-context.ts'
import { requireArtifactAccess } from '../../server/utils/guards/require-artifact-access.ts'
import { upsertArtifact } from '../../server/utils/artifact/repository.utils.ts'
import { createTestDatabase } from './support/database.ts'

const shared = vi.hoisted(() => ({ db: undefined as Database | undefined }))
const securityLog = vi.hoisted(() => vi.fn())
vi.mock('../../server/db/use-db.ts', () => ({ useDB: () => shared.db }))
const adapters = vi.hoisted(() => ({
  tokenValidator: vi.fn(),
  podLookup: vi.fn(),
}))
vi.mock('../../server/utils/auth/kubernetes-adapters.utils.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../../server/utils/auth/kubernetes-adapters.utils.ts')>(),
  createKubernetesAdapters: () => adapters,
}))
vi.mock('../../server/utils/log-security-event.utils.ts', () => ({ logSecurityEvent: securityLog }))
let database: Awaited<ReturnType<typeof createTestDatabase>>
let connection: ReturnType<typeof database.connect>
beforeAll(async () => {
  database = await createTestDatabase()
  connection = database.connect()
  shared.db = connection.db
})
afterAll(async () => {
  await connection?.pool.end()
  await database?.drop()
})
function eventFor(role: 'planner' | 'coder' | 'reviewer', workflowUid: string, nodeId: string = role) {
  adapters.tokenValidator.mockResolvedValue({
    authenticated: true,
    audienceMatches: true,
    namespace: 'agents',
    serviceAccount: role,
    podName: nodeId,
    podUid: nodeId,
  })
  adapters.podLookup.mockResolvedValue({
    uid: nodeId,
    serviceAccount: role,
    workflowUid,
    annotations: {
      'workflows.argoproj.io/node-id': nodeId,
      'flok-ai.com/model': 'openai/gpt-5.2-codex',
    },
  })
  return {
    node: { req: { headers: { authorization: 'Bearer projected-token' } } },
    context: {},
  } as unknown as H3Event
}

test('verified pod roles create steps and enforce plan access', async () => {
  const workflowUid = randomUUID()
  await createRun(connection.db, workflowUid, {
    workflowType: 'initial-release',
    repository: 'flok-ai/platform-services',
    issueNumber: 69,
    stepModels: {},
  })
  const producer = eventFor('planner', workflowUid)
  adapters.tokenValidator.mockClear()
  adapters.podLookup.mockClear()
  await requireAuthentication(producer)
  await requireStepContext(producer)
  expect(adapters.tokenValidator).toHaveBeenCalledTimes(1)
  expect(adapters.podLookup).toHaveBeenCalledTimes(1)
  const reference = producer.context.step!.outputs[0]!
  const { record } = await upsertArtifact(connection.db, reference, { contentType: 'text/plain' })
  for (const role of ['coder', 'reviewer'] as const) {
    const consumer = eventFor(role, workflowUid)
    await requireAuthentication(consumer)
    await requireStepContext(consumer)
    expect(consumer.context.step!.inputs).toEqual([reference])
    await requireArtifactAccess(consumer, record.id, () => 'read')
    securityLog.mockClear()
    await expect(requireArtifactAccess(consumer, record.id, () => 'update')).rejects.toMatchObject({ statusCode: 403 })
    expect(securityLog).toHaveBeenCalledTimes(1)
  }
  const orphan = eventFor('coder', randomUUID())
  await requireAuthentication(orphan)
  await expect(requireStepContext(orphan)).rejects.toMatchObject({ statusCode: 403 })
  expect(orphan.context.step).toBeUndefined()
})

test('a second pod with the same role cannot access the first pod’s transcript', async () => {
  const workflowUid = randomUUID()
  await createRun(connection.db, workflowUid, {
    workflowType: 'initial-release',
    repository: 'flok-ai/platform-services',
    issueNumber: 56,
    stepModels: {},
  })
  const producer = eventFor('coder', workflowUid, 'first-coder')
  await requireAuthentication(producer)
  await requireStepContext(producer)
  const step = producer.context.step!
  expect(step.model).toBe('openai/gpt-5.2-codex')
  const { record } = await upsertArtifact(connection.db, {
    runId: step.runId,
    producerStepId: step.stepId,
    name: 'transcript',
  }, { contentType: 'application/json' })
  await requireArtifactAccess(producer, record.id, () => 'update')
  await expect(requireArtifactAccess(producer, record.id, () => 'read')).rejects.toMatchObject({ statusCode: 403 })

  const otherPod = eventFor('coder', workflowUid, 'second-coder')
  await requireAuthentication(otherPod)
  await requireStepContext(otherPod)
  expect(otherPod.context.step!.stepId).not.toBe(step.stepId)
  await expect(requireArtifactAccess(otherPod, record.id, () => 'update')).rejects.toMatchObject({ statusCode: 404 })
  await expect(requireArtifactAccess(otherPod, record.id, () => 'read')).rejects.toMatchObject({ statusCode: 404 })
})
