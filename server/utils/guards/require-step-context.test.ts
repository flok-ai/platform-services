import { beforeEach, expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import { requireStepContext } from './require-step-context.ts'
import { requireWorkflowCaller } from './require-workflow-caller.ts'
import { findOrCreateStep } from '../run/repository.utils.ts'

const mocks = vi.hoisted(() => ({
  tokenValidator: vi.fn(),
  podLookup: vi.fn(),
}))
vi.mock('../auth/kubernetes-adapters.utils.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../auth/kubernetes-adapters.utils.ts')>(),
  createKubernetesAdapters: vi.fn(() => mocks),
}))
vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))
vi.mock('../../db/use-db.ts', () => ({ useDB: () => ({}) }))
vi.mock('../run/repository.utils.ts', () => ({ findOrCreateStep: vi.fn() }))

const workflowUid = '10000000-0000-4000-8000-000000000001'
const runId = '10000000-0000-4000-8000-000000000002'
const stepId = '20000000-0000-4000-8000-000000000001'
const plannerId = '20000000-0000-4000-8000-000000000002'
const identity = {
  authenticated: true,
  audienceMatches: true,
  namespace: 'agents',
  serviceAccount: 'coder',
  podName: 'coder-pod',
  podUid: 'pod-uid',
}
const pod = {
  uid: identity.podUid,
  serviceAccount: identity.serviceAccount,
  workflowUid,
  annotations: { 'workflows.argoproj.io/node-id': 'workflow-node' },
}

function eventFor() {
  return {
    node: { req: { headers: { authorization: 'Bearer projected-token' } } },
    context: {},
  } as unknown as H3Event
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.tokenValidator.mockResolvedValue(identity)
  mocks.podLookup.mockResolvedValue(pod)
})

test('derives step and plan scope from the reviewed pod', async () => {
  vi.mocked(findOrCreateStep).mockResolvedValue({
    step: {
      id: stepId,
      runId,
      nodeId: 'workflow-node',
      role: 'coder',
    },
    planner: { id: plannerId },
  })
  const event = eventFor()
  await requireStepContext(event)
  expect(mocks.podLookup).toHaveBeenCalledWith({
    namespace: 'agents',
    podName: 'coder-pod',
  })
  expect(findOrCreateStep).toHaveBeenCalledWith({}, workflowUid, 'workflow-node', 'coder')
  expect(event.context.step).toEqual({
    runId,
    stepId,
    role: 'coder',
    model: null,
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
  [
    'wrong audience',
    { audienceMatches: false },
    {},
    401,
  ],
  [
    'unknown role',
    { serviceAccount: 'default' },
    {},
    403,
  ],
  [
    'wrong namespace',
    { namespace: 'default' },
    {},
    403,
  ],
  [
    'UID mismatch',
    {},
    { uid: 'other-pod' },
    403,
  ],
  [
    'ServiceAccount mismatch',
    {},
    { serviceAccount: 'planner' },
    403,
  ],
  [
    'missing owner',
    {},
    { workflowUid: undefined },
    403,
  ],
  [
    'missing node',
    {},
    { annotations: {} },
    403,
  ],
  [
    'foreman',
    { serviceAccount: 'foreman' },
    { serviceAccount: 'foreman' },
    403,
  ],
] as const)('rejects %s before looking up a step', async (_label, review, lookup, statusCode) => {
  mocks.tokenValidator.mockResolvedValue({
    ...identity,
    ...review,
  })
  mocks.podLookup.mockResolvedValue({
    ...pod,
    ...lookup,
  })
  const event = eventFor()
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode })
  expect(event.context.step).toBeUndefined()
  expect(findOrCreateStep).not.toHaveBeenCalled()
})

test('an authenticated pod without a registered run is rejected', async () => {
  vi.mocked(findOrCreateStep).mockResolvedValue(undefined)
  const event = eventFor()
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 403 })
  expect(event.context.step).toBeUndefined()
})

test('authenticates run-reporter without granting step context', async () => {
  mocks.tokenValidator.mockResolvedValue({
    ...identity,
    serviceAccount: 'run-reporter',
  })
  mocks.podLookup.mockResolvedValue({
    ...pod,
    serviceAccount: 'run-reporter',
  })
  const event = eventFor()
  await expect(requireWorkflowCaller(event)).resolves.toMatchObject({
    role: 'run-reporter',
    workflowUid,
  })
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 403 })
  expect(findOrCreateStep).not.toHaveBeenCalled()
  expect(event.context.step).toBeUndefined()
})

test('agent guards reject a viewer session without a ServiceAccount token', async () => {
  const event = {
    node: { req: { headers: { cookie: 'nuxt-auth-session=viewer-session' } } },
    context: {},
  } as unknown as H3Event
  await expect(requireWorkflowCaller(event)).rejects.toMatchObject({ statusCode: 401 })
  await expect(requireStepContext(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(mocks.tokenValidator).not.toHaveBeenCalled()
  expect(event.context.step).toBeUndefined()
})
