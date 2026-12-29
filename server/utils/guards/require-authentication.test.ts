import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createError } from 'h3'
import type { H3Event } from 'h3'
import { createKubernetesAdapters, KubernetesDependencyError } from '../auth/kubernetes-adapters.utils.ts'
import { requireAuthentication } from './require-authentication.ts'

const mocks = vi.hoisted(() => ({
  tokenValidator: vi.fn(),
  podLookup: vi.fn(),
}))
vi.mock('../auth/kubernetes-adapters.utils.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../auth/kubernetes-adapters.utils.ts')>(),
  createKubernetesAdapters: vi.fn(() => mocks),
}))
vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

const workflowUid = '10000000-0000-4000-8000-000000000001'
const user = {
  id: 'user-id',
  username: 'test-user',
  displayName: null,
  avatarUrl: null,
}
const session = vi.fn()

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
  agentImage: 'registry.example.com/agent-base:sha-abc123',
  agentImageId: null,
}

function request(authorization?: string) {
  return {
    node: {
      req: {
        headers: {
          ...(authorization === undefined ? {} : { authorization }),
          cookie: 'nuxt-auth-session=user-session',
        },
      },
    },
    context: {},
  } as unknown as H3Event
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.tokenValidator.mockResolvedValue(identity)
  mocks.podLookup.mockResolvedValue(pod)
  session.mockResolvedValue({ user })
  vi.stubGlobal('requireUserSession', session)
})

afterEach(() => vi.unstubAllGlobals())

test('propagates the anonymous session error and leaves the principal unset', async () => {
  const anonymous = createError({
    statusCode: 401,
    message: 'Unauthorized',
  })
  session.mockRejectedValue(anonymous)
  const event = {
    node: { req: { headers: {} } },
    context: {},
  } as unknown as H3Event
  await expect(requireAuthentication(event)).rejects.toBe(anonymous)
  expect(session).toHaveBeenCalledExactlyOnceWith(event)
  expect(createKubernetesAdapters).not.toHaveBeenCalled()
  expect(event.context.principal).toBeUndefined()
})

test('establishes a human principal from the session without calling Kubernetes', async () => {
  const event = request()
  await requireAuthentication(event)
  expect(session).toHaveBeenCalledExactlyOnceWith(event)
  expect(createKubernetesAdapters).not.toHaveBeenCalled()
  expect(event.context.principal).toEqual({
    kind: 'human',
    user,
  })
})

test('establishes one pod principal even when a session cookie is present', async () => {
  const event = request('Bearer projected-token')
  await requireAuthentication(event)
  expect(session).not.toHaveBeenCalled()
  expect(createKubernetesAdapters).toHaveBeenCalledExactlyOnceWith('platform-services')
  expect(mocks.tokenValidator).toHaveBeenCalledExactlyOnceWith('projected-token')
  expect(mocks.podLookup).toHaveBeenCalledExactlyOnceWith({
    namespace: 'agents',
    podName: 'coder-pod',
  })
  expect(event.context.principal).toEqual({
    kind: 'pod',
    pod: {
      role: 'coder',
      workflowUid,
      nodeId: 'workflow-node',
      model: null,
      agentImage: pod.agentImage,
      agentImageId: null,
    },
  })
  expect(event.context.step).toBeUndefined()
})

test.each([
  '',
  'Basic credentials',
  'Bearer',
])('rejects authorization header %j without session fallback', async (header) => {
  const event = request(header)
  await expect(requireAuthentication(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(session).not.toHaveBeenCalled()
  expect(createKubernetesAdapters).not.toHaveBeenCalled()
  expect(event.context.principal).toBeUndefined()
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
    'rejected TokenReview',
    { authenticated: false },
    {},
    401,
  ],
] as const)('rejects %s without session fallback', async (_label, review, lookup, statusCode) => {
  mocks.tokenValidator.mockResolvedValue({
    ...identity,
    ...review,
  })
  mocks.podLookup.mockResolvedValue({
    ...pod,
    ...lookup,
  })
  const event = request('Bearer projected-token')
  await expect(requireAuthentication(event)).rejects.toMatchObject({ statusCode })
  expect(session).not.toHaveBeenCalled()
  expect(event.context.principal).toBeUndefined()
})

test.each(['tokenValidator', 'podLookup'] as const)('propagates %s unavailability as 503 without session fallback', async (adapter) => {
  mocks[adapter].mockRejectedValue(new KubernetesDependencyError())
  const event = request('Bearer projected-token')
  await expect(requireAuthentication(event)).rejects.toMatchObject({ statusCode: 503 })
  expect(session).not.toHaveBeenCalled()
  expect(event.context.principal).toBeUndefined()
})
