import { beforeEach, expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import { requireStepContext } from './require-step-context.ts'
import type { RequestPrincipal } from '../../types/request-context.d.ts'
import { useDB } from '../../db/use-db.ts'
import { findOrCreateStep } from '../run/repository.utils.ts'

vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))
vi.mock('../../db/use-db.ts', () => ({ useDB: vi.fn(() => ({})) }))
vi.mock('../run/repository.utils.ts', () => ({ findOrCreateStep: vi.fn() }))

const workflowUid = '10000000-0000-4000-8000-000000000001'
const runId = '10000000-0000-4000-8000-000000000002'
const stepId = '20000000-0000-4000-8000-000000000001'
const plannerId = '20000000-0000-4000-8000-000000000002'
const pod = {
  role: 'coder',
  workflowUid,
  nodeId: 'workflow-node',
  model: null,
  agentImage: null,
  agentImageId: null,
} as const

function eventFor(principal: RequestPrincipal | undefined) {
  return { context: { principal } } as H3Event
}

beforeEach(() => vi.resetAllMocks())

test('derives step and plan scope from the verified pod principal', async () => {
  vi.mocked(findOrCreateStep).mockResolvedValue({
    step: {
      id: stepId,
      runId,
      nodeId: 'workflow-node',
      role: 'coder',
    },
    planner: { id: plannerId },
  })
  const event = eventFor({
    kind: 'pod',
    pod,
  })
  await requireStepContext(event)
  expect(findOrCreateStep).toHaveBeenCalledWith({}, workflowUid, 'workflow-node', 'coder')
  expect(event.context.step).toEqual({
    runId,
    stepId,
    role: 'coder',
    model: null,
    agentImage: null,
    agentImageId: null,
    inputs: [
      {
        runId,
        producerStepId: plannerId,
        name: 'plan',
      },
    ],
    outputs: [],
  })
})

test.each([
  {
    kind: 'human',
    user: {
      id: 'user-id',
      username: 'test-user',
      displayName: null,
      avatarUrl: null,
    },
  },
  undefined,
] as const)('rejects a request without a pod principal before opening the database', async (principal) => {
  const event = eventFor(principal)
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(event.context.step).toBeUndefined()
  expect(useDB).not.toHaveBeenCalled()
})

test.each([
  {
    ...pod,
    nodeId: undefined,
  },
  {
    ...pod,
    role: 'foreman',
  },
  {
    ...pod,
    role: 'run-reporter',
  },
] as const)('rejects ineligible step pod %j before opening the database', async (pod) => {
  const event = eventFor({
    kind: 'pod',
    pod,
  })
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 403 })
  expect(event.context.step).toBeUndefined()
  expect(useDB).not.toHaveBeenCalled()
})

test('an authenticated pod without a registered run is rejected', async () => {
  vi.mocked(findOrCreateStep).mockResolvedValue(undefined)
  const event = eventFor({
    kind: 'pod',
    pod,
  })
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 403 })
  expect(event.context.step).toBeUndefined()
})
