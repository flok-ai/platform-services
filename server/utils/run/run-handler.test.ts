import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import registerRun from '#server/api/runs/index.post.ts'
import reportRun from '#server/api/runs/report.post.ts'
import { requireWorkflowCaller } from '../guards/require-workflow-caller.ts'
import { createRun, findRunForReport, recordRunReport, recordStepReport } from './repository.utils.ts'
import reportStep from '#server/api/steps/report.post.ts'
import { requireStepContext } from '../guards/require-step-context.ts'

vi.mock('../guards/require-workflow-caller.ts', () => ({ requireWorkflowCaller: vi.fn() }))
vi.mock('../guards/require-step-context.ts', () => ({ requireStepContext: vi.fn() }))
vi.mock('./repository.utils.ts', () => ({
  createRun: vi.fn(),
  findRunForReport: vi.fn(),
  recordRunReport: vi.fn(),
  recordStepReport: vi.fn(),
}))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))
vi.mock('#server/utils/log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

const workflowUid = '10000000-0000-4000-8000-000000000001'
const runId = '10000000-0000-4000-8000-000000000002'
const payload = {
  workflowType: 'initial-release',
  repository: 'flok-ai/platform-services',
  issueNumber: 69,
  stepModels: { planner: 'example-model' },
}

function eventFor(body?: object, path = '/api/runs') {
  const request = new IncomingMessage(new Socket())
  request.method = 'POST'
  request.url = path
  request.headers.authorization = 'Bearer test-token'
  if (body !== undefined) {
    const json = Buffer.from(JSON.stringify(body))
    request.headers['content-type'] = 'application/json'
    request.headers['content-length'] = String(json.length)
    request.push(json)
    request.push(null)
  }
  return createEvent(request, new ServerResponse(request))
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role: 'foreman',
    model: null,
    agentImage: null,
    agentImageId: null,
    workflowUid,
  })
})

afterEach(() => vi.unstubAllGlobals())

test.each([['/api/runs', registerRun], ['/api/runs/report', reportRun]] as const)('rejects a human session on POST %s before parsing or accessing a run', async (path, handler) => {
  vi.stubGlobal('requireUserSession', vi.fn().mockResolvedValue({ user: { id: 'human-id' } }))
  const event = eventFor({}, path)
  delete event.node.req.headers.authorization
  await expect(handler(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(event.node.req.readableDidRead).toBe(false)
  expect(requireWorkflowCaller).not.toHaveBeenCalled()
  expect(createRun).not.toHaveBeenCalled()
  expect(findRunForReport).not.toHaveBeenCalled()
})

test('foreman registers its own Workflow and receives only the run ID', async () => {
  vi.mocked(createRun).mockResolvedValue(runId)
  const event = eventFor(payload)
  expect(await registerRun(event)).toEqual({ runId })
  expect(createRun).toHaveBeenCalledWith({}, workflowUid, payload)
  expect(event.node.res.statusCode).toBe(201)
})

test('foreman receives a registration error for an unmapped repository', async () => {
  vi.mocked(createRun).mockResolvedValue(undefined)
  await expect(registerRun(eventFor(payload))).rejects.toMatchObject({
    statusCode: 400,
    message: 'Repository is not registered',
  })
})

test.each([
  'planner',
  'coder',
  'reviewer',
  'run-reporter',
] as const)('%s cannot register a run', async (role) => {
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role,
    model: null,
    agentImage: null,
    agentImageId: null,
    workflowUid,
  })
  await expect(registerRun(eventFor())).rejects.toMatchObject({ statusCode: 403 })
  expect(createRun).not.toHaveBeenCalled()
})

test('rejects caller-supplied workflow identity with a structured validation error', async () => {
  const event = eventFor({
    ...payload,
    workflowUid,
  })
  await expect(registerRun(event)).rejects.toMatchObject({
    statusCode: 400,
    data: { formErrors: expect.any(Array) },
  })
  expect(createRun).not.toHaveBeenCalled()
})

test.each([{ workflowsVersion: 'invalid version' }, { stepTurnCaps: { coder: 0 } }])('foreman registration rejects invalid provenance %j', async (fields) => {
  await expect(registerRun(eventFor({
    ...payload,
    ...fields,
  }))).rejects.toMatchObject({ statusCode: 400 })
  expect(createRun).not.toHaveBeenCalled()
})

test.each([
  {
    workflowsVersion: 'v0.3.1-2-g1a2b3c4',
    stepTurnCaps: { coder: 150 },
  },
  {
    workflowsVersion: null,
    stepTurnCaps: null,
  },
])('foreman registration accepts optional provenance %j', async (fields) => {
  vi.mocked(createRun).mockResolvedValue(runId)
  await expect(registerRun(eventFor({
    ...payload,
    ...fields,
  }))).resolves.toEqual({ runId })
  expect(createRun).toHaveBeenCalledWith({}, workflowUid, {
    ...payload,
    ...fields,
  })
})

const stepId = '20000000-0000-4000-8000-000000000001'
const model = 'openai/gpt-5.2-codex'
const podMetadata = {
  model,
  agentImage: 'agent-base:v0.4.0',
  agentImageId: 'registry/agent-base@sha256:0123456789abcdef',
}
const report = {
  startedAt: '2026-11-30T10:00:00Z',
  finishedAt: '2026-11-30T10:01:00Z',
  exitCode: 143,
  usage: null,
}

test('step reports target the authenticated pod and duplicate reports return 409', async () => {
  vi.mocked(requireStepContext).mockImplementation(async (event) => {
    event.context.step = {
      runId,
      stepId,
      ...podMetadata,
      role: 'coder',
      inputs: [],
      outputs: [],
    }
  })
  vi.mocked(recordStepReport).mockResolvedValueOnce({
    costUsd: null,
    cause: 'timed_out',
  }).mockResolvedValueOnce(undefined)

  await expect(reportStep(eventFor(report, '/api/steps/report'))).resolves.toEqual({
    stepId,
    model,
    costUsd: null,
    cause: 'timed_out',
  })
  await expect(reportStep(eventFor(report, '/api/steps/report'))).rejects.toMatchObject({ statusCode: 409 })
  expect(recordStepReport).toHaveBeenCalledWith({}, runId, stepId, podMetadata, report)

  await expect(reportStep(eventFor({
    ...report,
    stepId: 'another-step',
  }, '/api/steps/report'))).rejects.toMatchObject({ statusCode: 400 })
  await expect(reportStep(eventFor({
    ...report,
    stopSignal: 'unknown',
  }, '/api/steps/report'))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { stopSignal: expect.any(Array) } },
  })
  for (const field of ['agentImage', 'agentImageId']) {
    await expect(reportStep(eventFor({
      ...report,
      [field]: 'caller-supplied-image',
    }, '/api/steps/report'))).rejects.toMatchObject({ statusCode: 400 })
  }
  expect(recordStepReport).toHaveBeenCalledTimes(2)
})

test.each([401, 403])('step reports honor authentication error %i before reading input', async (statusCode) => {
  vi.mocked(requireStepContext).mockRejectedValueOnce(createError({ statusCode }))
  await expect(reportStep(eventFor({}, '/api/steps/report'))).rejects.toMatchObject({ statusCode })
  expect(recordStepReport).not.toHaveBeenCalled()
})

const runReport = {
  status: 'Succeeded',
  durationSeconds: 734.2,
  prUrl: 'https://github.com/flok-ai/platform-services/pull/73',
  failures: [],
} as const

test.each([
  'foreman',
  'planner',
  'coder',
  'reviewer',
] as const)('%s cannot report a run', async (role) => {
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role,
    model: null,
    agentImage: null,
    agentImageId: null,
    workflowUid,
  })
  await expect(reportRun(eventFor(undefined, '/api/runs/report'))).rejects.toMatchObject({ statusCode: 403 })
  expect(findRunForReport).not.toHaveBeenCalled()
  expect(recordRunReport).not.toHaveBeenCalled()
})

test('run reporting honors authentication failures before reading input', async () => {
  vi.mocked(requireWorkflowCaller).mockRejectedValueOnce(createError({ statusCode: 401 }))
  await expect(reportRun(eventFor(undefined, '/api/runs/report'))).rejects.toMatchObject({ statusCode: 401 })
  expect(findRunForReport).not.toHaveBeenCalled()
})

test('run reporting validates input and matches the repository case-insensitively before recording', async () => {
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role: 'run-reporter',
    model: null,
    agentImage: null,
    agentImageId: null,
    workflowUid,
  })
  const submit = (body: object = runReport) => reportRun(eventFor(body, '/api/runs/report'))
  await expect(submit({
    ...runReport,
    durationSeconds: -1,
  })).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { durationSeconds: expect.any(Array) } },
  })
  expect(findRunForReport).not.toHaveBeenCalled()

  await expect(submit()).rejects.toMatchObject({ statusCode: 403 })
  expect(findRunForReport).toHaveBeenCalledWith({}, workflowUid)
  vi.mocked(findRunForReport).mockResolvedValue({
    id: runId,
    repository: 'Flok-AI/Platform-Services',
  })
  await expect(submit({
    ...runReport,
    prUrl: 'https://github.com/flok-ai/other/pull/73',
  })).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { prUrl: expect.any(Array) } },
  })
  expect(recordRunReport).not.toHaveBeenCalled()

  vi.mocked(recordRunReport).mockResolvedValueOnce({ runId })
  const event = eventFor(runReport, '/api/runs/report')
  await expect(reportRun(event)).resolves.toEqual({ runId })
  expect(event.node.res.statusCode).toBe(200)
  expect(recordRunReport).toHaveBeenCalledWith({}, runId, runReport)
  await expect(submit()).rejects.toMatchObject({ statusCode: 409 })
})

const taskContext = {
  title: 'Task title',
  tldr: 'Short context',
  tldrModel: 'example-model',
  tldrSourceHash: 'a'.repeat(64),
}
const assessment = {
  version: 1,
  kind: 'fix',
  estimatedMinutes: 45,
  specification: 'detailed',
  rationale: 'Contained change',
}

test('registration accepts issue context and rejects malformed or injected identity fields', async () => {
  vi.mocked(createRun).mockResolvedValue(runId)
  await expect(registerRun(eventFor({
    ...payload,
    issue: taskContext,
  }))).resolves.toEqual({ runId })
  expect(createRun).toHaveBeenLastCalledWith({}, workflowUid, {
    ...payload,
    issue: taskContext,
  })
  vi.mocked(createRun).mockClear()
  for (const issue of [
    {
      ...taskContext,
      title: 'x'.repeat(257),
    },
    {
      ...taskContext,
      tldr: 'x'.repeat(501),
    },
    {
      ...taskContext,
      tldrSourceHash: 'invalid',
    },
    {
      ...taskContext,
      repositoryId: runId,
    },
  ]) {
    await expect(registerRun(eventFor({
      ...payload,
      issue,
    }))).rejects.toMatchObject({ statusCode: 400 })
  }
  expect(createRun).not.toHaveBeenCalled()
})

test.each([
  'planner',
  'coder',
  'reviewer',
] as const)('checks context fields for authenticated %s steps', async (role) => {
  vi.mocked(requireStepContext).mockImplementation(async (event) => {
    event.context.step = {
      runId,
      stepId,
      role,
      ...podMetadata,
      inputs: [],
      outputs: [],
    }
  })
  vi.mocked(recordStepReport).mockResolvedValue({
    costUsd: null,
    cause: null,
  })
  const fields = role === 'planner' ? { assessment } : role === 'coder' ? { branch: 'agent/task' } : {}
  await reportStep(eventFor({
    ...report,
    ...fields,
    summary: 'x'.repeat(2000),
  }))
  expect(recordStepReport).toHaveBeenCalledWith({}, runId, stepId, podMetadata, {
    ...report,
    ...fields,
    summary: 'x'.repeat(2000),
  })
  vi.mocked(recordStepReport).mockClear()
  const forbidden = role === 'planner' ? { branch: null } : { assessment }
  await expect(reportStep(eventFor({
    ...report,
    ...forbidden,
  }))).rejects.toMatchObject({ statusCode: 400 })
  for (const invalid of [
    { version: 2 },
    { size: 'small' },
    { estimatedMinutes: 0 },
    { estimatedMinutes: 1.5 },
    { estimatedMinutes: 100_001 },
  ]) {
    await expect(reportStep(eventFor({
      ...report,
      assessment: {
        ...assessment,
        ...invalid,
      },
    }))).rejects.toMatchObject({ statusCode: 400 })
  }
  expect(recordStepReport).not.toHaveBeenCalled()
})

test('run report accepts PR context only with a valid PR URL in its own repository', async () => {
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role: 'run-reporter',
    workflowUid,
    model: null,
    agentImage: null,
    agentImageId: null,
  })
  vi.mocked(findRunForReport).mockResolvedValue({
    id: runId,
    repository: payload.repository,
  })
  vi.mocked(recordRunReport).mockResolvedValue({ runId })
  await expect(reportRun(eventFor({
    ...runReport,
    pullRequest: taskContext,
  }))).resolves.toEqual({ runId })
  vi.mocked(recordRunReport).mockClear()
  for (const fields of [
    { prUrl: null },
    { prUrl: 'https://github.com/flok-ai/other/pull/1' },
    {
      pullRequest: {
        ...taskContext,
        number: 10,
      },
    },
  ]) {
    await expect(reportRun(eventFor({
      ...runReport,
      pullRequest: taskContext,
      ...fields,
    }))).rejects.toMatchObject({ statusCode: 400 })
  }
  expect(recordRunReport).not.toHaveBeenCalled()
})
