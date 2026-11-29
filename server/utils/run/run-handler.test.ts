import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import registerRun from '#server/api/runs/index.post.ts'
import { requireWorkflowCaller } from '../guards/require-workflow-caller.ts'
import { createRun } from './repository.utils.ts'

vi.mock('../guards/require-workflow-caller.ts', () => ({ requireWorkflowCaller: vi.fn() }))
vi.mock('./repository.utils.ts', () => ({ createRun: vi.fn() }))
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

function eventFor(body?: object) {
  const request = new IncomingMessage(new Socket())
  request.method = 'POST'
  request.url = '/api/runs'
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
