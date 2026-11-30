import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import registerRun from '#server/api/runs/index.post.ts'
import { requireWorkflowCaller } from '../guards/require-workflow-caller.ts'
import { createRun, recordStepReport } from './repository.utils.ts'
import reportStep from '#server/api/steps/report.post.ts'
import { requireStepContext } from '../guards/require-step-context.ts'

vi.mock('../guards/require-workflow-caller.ts', () => ({ requireWorkflowCaller: vi.fn() }))
vi.mock('../guards/require-step-context.ts', () => ({ requireStepContext: vi.fn() }))
vi.mock('./repository.utils.ts', () => ({
  createRun: vi.fn(),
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
    workflowUid,
  })
})

test('foreman registers its own Workflow and receives only the run ID', async () => {
  vi.mocked(createRun).mockResolvedValue(runId)
  const event = eventFor(payload)
  expect(await registerRun(event)).toEqual({ runId })
  expect(createRun).toHaveBeenCalledWith({}, workflowUid, payload)
  expect(event.node.res.statusCode).toBe(201)
})

test.each([
  'planner',
  'coder',
  'reviewer',
] as const)('%s cannot register a run', async (role) => {
  vi.mocked(requireWorkflowCaller).mockResolvedValue({
    role,
    model: null,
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

const stepId = '20000000-0000-4000-8000-000000000001'
const model = 'openai/gpt-5.2-codex'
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
      model,
      role: 'coder',
      inputs: [],
      outputs: [],
    }
  })
  vi.mocked(recordStepReport).mockResolvedValueOnce({
    costUsd: null,
    cause: 'time-limit',
  }).mockResolvedValueOnce(undefined)

  await expect(reportStep(eventFor(report, '/api/steps/report'))).resolves.toEqual({
    stepId,
    model,
    costUsd: null,
    cause: 'time-limit',
  })
  await expect(reportStep(eventFor(report, '/api/steps/report'))).rejects.toMatchObject({ statusCode: 409 })
  expect(recordStepReport).toHaveBeenCalledWith({}, runId, stepId, model, report)

  await expect(reportStep(eventFor({
    ...report,
    stepId: 'another-step',
  }, '/api/steps/report'))).rejects.toMatchObject({ statusCode: 400 })
  expect(recordStepReport).toHaveBeenCalledTimes(2)
})

test.each([401, 403])('step reports honor authentication error %i before reading input', async (statusCode) => {
  vi.mocked(requireStepContext).mockRejectedValueOnce(createError({ statusCode }))
  await expect(reportStep(eventFor({}, '/api/steps/report'))).rejects.toMatchObject({ statusCode })
  expect(recordStepReport).not.toHaveBeenCalled()
})
