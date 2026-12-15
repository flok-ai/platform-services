import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import listRunsHandler from '#server/api/runs/index.get.ts'
import getRun from '#server/api/runs/[runId].get.ts'
import { requireAuthentication } from '../guards/require-authentication.ts'
import { requireUser } from '../guards/require-user.ts'
import { findRun, listRuns } from './read-repository.utils.ts'

vi.mock('../guards/require-authentication.ts', () => ({ requireAuthentication: vi.fn() }))
vi.mock('../guards/require-user.ts', () => ({ requireUser: vi.fn() }))
vi.mock('./read-repository.utils.ts', () => ({
  listRuns: vi.fn(),
  findRun: vi.fn(),
}))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))

const runId = '10000000-0000-4000-8000-000000000001'
const summary = {
  id: runId,
  repository: 'flok-ai/platform-services',
  repositoryId: '30000000-0000-4000-8000-000000000001',
  repositorySlug: 'flok-ai-platform-services',
  projectId: '40000000-0000-4000-8000-000000000001',
  projectSlug: 'flok-3fa9',
  projectName: 'Flok',
  issueNumber: 83,
  issue: {
    number: 83,
    title: null,
    tldr: null,
  },
  pullRequest: null,
  prUrl: null,
  status: null,
  durationSeconds: null,
  costUsd: 0,
  createdAt: '2026-12-05T00:00:00.000Z',
  steps: [],
}

function eventFor(id?: string) {
  const request = new IncomingMessage(new Socket())
  request.method = 'GET'
  const event = createEvent(request, new ServerResponse(request))
  if (id !== undefined) {
    event.context.params = { runId: id }
  }
  return event
}

beforeEach(() => {
  vi.resetAllMocks()
})

test('returns run summaries and prevents caching', async () => {
  vi.mocked(listRuns).mockResolvedValue([summary])
  const event = eventFor()
  expect(await listRunsHandler(event)).toEqual([summary])
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('returns the requested run and its steps', async () => {
  const detail = {
    ...summary,
    branch: null,
    assessment: null,
    workflowsVersion: 'v0.4.0',
    stepTurnCaps: { coder: 150 },
    steps: [],
  }
  vi.mocked(findRun).mockResolvedValue(detail)
  const event = eventFor(runId)
  expect(await getRun(event)).toEqual(detail)
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(findRun).toHaveBeenCalledWith({}, runId)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated reads before validation or database lookup', async () => {
  vi.mocked(requireAuthentication).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(listRunsHandler(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  await expect(getRun(eventFor('invalid'))).rejects.toMatchObject({ statusCode: 401 })
  expect(listRuns).not.toHaveBeenCalled()
  expect(findRun).not.toHaveBeenCalled()
})

test('rejects an invalid run ID with a field error', async () => {
  await expect(getRun(eventFor('invalid'))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { runId: [expect.any(String)] } },
  })
  expect(findRun).not.toHaveBeenCalled()
})

test('returns 404 for a valid ID without a matching run', async () => {
  vi.mocked(findRun).mockResolvedValue(undefined)
  await expect(getRun(eventFor(runId))).rejects.toMatchObject({ statusCode: 404 })
})

test('rejects pod principals before reading run context', async () => {
  vi.mocked(requireUser).mockImplementation(() => {
    throw createError({ statusCode: 401 })
  })
  await expect(listRunsHandler(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  await expect(getRun(eventFor(runId))).rejects.toMatchObject({ statusCode: 401 })
  expect(listRuns).not.toHaveBeenCalled()
  expect(findRun).not.toHaveBeenCalled()
})
