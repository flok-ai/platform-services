import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createKubernetesAdapters } from './kubernetes-adapters.utils.ts'

vi.mock('node:fs/promises', () => ({ readFile: vi.fn(async () => 'platform-service-token') }))
const fetchApi = vi.fn<typeof fetch>()
const adapters = createKubernetesAdapters('platform-services', {})
const workflowUid = '10000000-0000-4000-8000-000000000001'

beforeEach(() => {
  fetchApi.mockReset()
  vi.stubGlobal('fetch', fetchApi)
})
afterEach(() => vi.unstubAllGlobals())

test.each(['platform-services', 'token-broker'])('requires the configured audience in the review, got %s', async (audience) => {
  fetchApi.mockResolvedValue(Response.json({
    status: {
      authenticated: true,
      audiences: [audience],
      user: {
        username: 'system:serviceaccount:agents:coder',
        extra: {
          'authentication.kubernetes.io/pod-name': ['coder-pod'],
          'authentication.kubernetes.io/pod-uid': ['pod-uid'],
        },
      },
    },
  }, { status: 201 }))
  const result = await adapters.tokenValidator('projected-token')
  expect(result.authenticated).toBe(audience === 'platform-services')
  const [url, init] = fetchApi.mock.calls[0]!
  expect(String(url)).toBe('https://kubernetes.default.svc/apis/authentication.k8s.io/v1/tokenreviews')
  expect(JSON.parse(String(init?.body)).spec).toEqual({
    token: 'projected-token',
    audiences: ['platform-services'],
  })
  expect(init?.headers).toMatchObject({ authorization: 'Bearer platform-service-token' })
})

test('reads the Argo node ID and controlling Workflow UID from the looked-up pod', async () => {
  fetchApi.mockResolvedValue(Response.json({
    metadata: {
      uid: 'pod-uid',
      annotations: { 'workflows.argoproj.io/node-id': 'run-node' },
      ownerReferences: [
        {
          apiVersion: 'apps/v1',
          kind: 'Deployment',
          uid: 'other',
          controller: false,
        },
        {
          apiVersion: 'argoproj.io/v1alpha1',
          kind: 'Workflow',
          uid: workflowUid,
          controller: true,
        },
      ],
    },
    spec: { serviceAccountName: 'coder' },
  }))
  await expect(adapters.podLookup({
    namespace: 'agents',
    podName: 'coder-pod',
  })).resolves.toEqual({
    uid: 'pod-uid',
    serviceAccount: 'coder',
    annotations: { 'workflows.argoproj.io/node-id': 'run-node' },
    workflowUid,
    agentImage: null,
    agentImageId: null,
  })
  expect(String(fetchApi.mock.calls[0]![0])).toBe('https://kubernetes.default.svc/api/v1/namespaces/agents/pods/coder-pod')
})

test.each([
  {
    name: 'keeps the full main container reference even when the annotation differs',
    containers: [
      {
        name: 'wait',
        image: 'registry.example.com/wait:latest',
      },
      {
        name: 'main',
        image: 'registry.example.com/agent-base:sha-abc123',
      },
    ],
    annotations: { 'flok-ai.com/agent-image': 'agent-base:v0.4.0' },
    agentImage: 'registry.example.com/agent-base:sha-abc123',
  },
  {
    name: 'falls back to the legacy annotation when the main image is absent',
    containers: [{ name: 'main' }],
    annotations: { 'flok-ai.com/agent-image': ' agent-base:v0.4.0 ' },
    agentImage: 'agent-base:v0.4.0',
  },
  {
    name: 'returns null when the pod only declares a sidecar image',
    containers: [
      {
        name: 'wait',
        image: 'registry.example.com/wait:latest',
      },
    ],
    annotations: {},
    agentImage: null,
  },
])('$name', async ({
  containers, annotations, agentImage,
}) => {
  fetchApi.mockResolvedValue(Response.json({
    metadata: {
      uid: 'pod-uid',
      annotations,
    },
    spec: {
      serviceAccountName: 'coder',
      containers,
    },
  }))
  await expect(adapters.podLookup({
    namespace: 'agents',
    podName: 'coder-pod',
  })).resolves.toMatchObject({ agentImage })
})

test.each([
  [undefined, null],
  [
    {
      containerStatuses: [
        {
          name: 'wait',
          imageID: 'sha256:sidecar',
        },
      ],
    },
    null,
  ],
  [
    {
      containerStatuses: [
        null,
        {
          name: 'main',
          imageID: 42,
        },
      ],
    },
    null,
  ],
  [
    {
      containerStatuses: [
        {
          name: 'wait',
          imageID: 'sha256:sidecar',
        },
        {
          name: 'main',
          imageID: 'registry/agent-base@sha256:0123456789abcdef',
        },
      ],
    },
    'registry/agent-base@sha256:0123456789abcdef',
  ],
])('reads only a usable main container image ID from %j', async (status, agentImageId) => {
  fetchApi.mockResolvedValue(Response.json({
    metadata: {
      uid: 'pod-uid',
      annotations: { 'flok-ai.com/agent-image': 'agent-base:v0.4.0' },
    },
    spec: { serviceAccountName: 'coder' },
    status,
  }))
  await expect(adapters.podLookup({
    namespace: 'agents',
    podName: 'coder-pod',
  })).resolves.toMatchObject({
    annotations: { 'flok-ai.com/agent-image': 'agent-base:v0.4.0' },
    agentImageId,
  })
})
