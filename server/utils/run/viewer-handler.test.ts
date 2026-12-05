import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import listRuns from '#server/api/runs/index.get.ts'
import getRun from '#server/api/runs/[runId].get.ts'
import { requireViewerUser } from '../guards/require-viewer-user.ts'
import { findViewerRun, listViewerRuns } from './viewer-repository.utils.ts'

vi.mock('../guards/require-viewer-user.ts', () => ({ requireViewerUser: vi.fn() }))
vi.mock('./viewer-repository.utils.ts', () => ({
  listViewerRuns: vi.fn(),
  findViewerRun: vi.fn(),
}))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))

const runId = '10000000-0000-4000-8000-000000000001'
const summary = {
  id: runId,
  repository: 'flok-ai/platform-services',
  issueNumber: 83,
  prUrl: null,
  status: null,
  durationSeconds: null,
  costUsd: 0,
  createdAt: '2026-12-05T00:00:00.000Z',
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
  vi.mocked(listViewerRuns).mockResolvedValue([summary])
  const event = eventFor()
  expect(await listRuns(event)).toEqual([summary])
  expect(requireViewerUser).toHaveBeenCalledWith(event)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('returns the requested run and its steps', async () => {
  const detail = {
    ...summary,
    steps: [],
  }
  vi.mocked(findViewerRun).mockResolvedValue(detail)
  const event = eventFor(runId)
  expect(await getRun(event)).toEqual(detail)
  expect(requireViewerUser).toHaveBeenCalledWith(event)
  expect(findViewerRun).toHaveBeenCalledWith({}, runId)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated reads before validation or database lookup', async () => {
  vi.mocked(requireViewerUser).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(listRuns(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  await expect(getRun(eventFor('invalid'))).rejects.toMatchObject({ statusCode: 401 })
  expect(listViewerRuns).not.toHaveBeenCalled()
  expect(findViewerRun).not.toHaveBeenCalled()
})

test('rejects an invalid run ID with a field error', async () => {
  await expect(getRun(eventFor('invalid'))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { runId: [expect.any(String)] } },
  })
  expect(findViewerRun).not.toHaveBeenCalled()
})

test('returns 404 for a valid ID without a matching run', async () => {
  vi.mocked(findViewerRun).mockResolvedValue(undefined)
  await expect(getRun(eventFor(runId))).rejects.toMatchObject({ statusCode: 404 })
})
